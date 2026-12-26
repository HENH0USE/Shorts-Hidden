importScripts("security.js");
YSTSecurity.installBackgroundGuards();

const INCOGNITO_TARGET_KEY = "yst-incognito-target";
let openQueue = Promise.resolve();
const activeSkipSessions = new Set();

function callChrome(method, ...args) {
  return new Promise((resolve, reject) => {
    method(...args, (result) => {
      const error = chrome.runtime.lastError;
      if (error) reject(new Error(error.message));
      else resolve(result);
    });
  });
}

async function clickSkipWithMouse(tabId) {
  if (activeSkipSessions.has(tabId)) return { ok: false, error: "A mouse click is already in progress" };
  if (!YSTSecurity.reserveConnection(tabId)) return { ok: false, error: "Debugger connection rate limited" };
  activeSkipSessions.add(tabId);
  const target = { tabId };
  let attached = false;
  let pressed = false;
  let point;
  try {
    await YSTSecurity.verifyYouTubeTab(tabId);
    await callChrome(chrome.debugger.attach.bind(chrome.debugger), target, "1.3");
    attached = true;
    // Attaching can change the viewport. Ask the content script for the current button position.
    const getPoint = () => callChrome(chrome.tabs.sendMessage.bind(chrome.tabs), tabId, { type: "yst-get-skip-point" }, { frameId: 0 });
    point = await getPoint();
    if (!point || !Number.isFinite(point.x) || !Number.isFinite(point.y)) throw new Error("Skip button is no longer visible");
    const mouse = (type, extra = {}) => callChrome(chrome.debugger.sendCommand.bind(chrome.debugger), target, "Input.dispatchMouseEvent", { type, ...point, ...extra });
    await YSTSecurity.verifyYouTubeTab(tabId);
    await mouse("mouseMoved");
    const updatedPoint = await getPoint();
    if (!updatedPoint || !Number.isFinite(updatedPoint.x) || !Number.isFinite(updatedPoint.y)) throw new Error("Skip button disappeared on hover");
    point = updatedPoint;
    await YSTSecurity.verifyYouTubeTab(tabId);
    await mouse("mouseMoved");
    const finalPoint = await getPoint();
    if (!finalPoint || !Number.isFinite(finalPoint.x) || !Number.isFinite(finalPoint.y) ||
        Math.hypot(finalPoint.x - point.x, finalPoint.y - point.y) > 12) {
      throw new Error("Skip button moved before click");
    }
    // Hover styling can shift the button by a few pixels.
    point = finalPoint;
    await mouse("mouseMoved");
    await YSTSecurity.verifyYouTubeTab(tabId);
    await mouse("mousePressed", { button: "left", clickCount: 1 });
    pressed = true;
    await mouse("mouseReleased", { button: "left", clickCount: 1 });
    pressed = false;
    return { ok: true };
  } catch (error) {
    return { ok: false, error: error.message };
  } finally {
    if (attached && pressed && point) {
      try { await callChrome(chrome.debugger.sendCommand.bind(chrome.debugger), target, "Input.dispatchMouseEvent", { type: "mouseReleased", ...point, button: "left", clickCount: 1 }); } catch (e) {}
    }
    if (attached) {
      try { await callChrome(chrome.debugger.detach.bind(chrome.debugger), target); } catch (e) {}
    }
    activeSkipSessions.delete(tabId);
  }
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "yst-skip-ad-mouse") return;
  if (!YSTSecurity.isYouTubeSender(sender)) {
    sendResponse({ ok: false, error: "Invalid YouTube tab" });
    return;
  }
  clickSkipWithMouse(sender.tab.id).then(sendResponse, (error) => sendResponse({ ok: false, error: error.message }));
  return true;
});

function getWindows() {
  return new Promise((resolve) => {
    chrome.windows.getAll({ populate: true }, (windows) => {
      if (chrome.runtime.lastError) {
        resolve([]);
        return;
      }
      resolve(windows || []);
    });
  });
}

function getSavedTarget() {
  return new Promise((resolve) => {
    chrome.storage.local.get(INCOGNITO_TARGET_KEY, (values) => {
      resolve(values[INCOGNITO_TARGET_KEY] || null);
    });
  });
}

function saveTarget(target) {
  return new Promise((resolve) => {
    chrome.storage.local.set({ [INCOGNITO_TARGET_KEY]: target }, () => resolve());
  });
}

function queryWindowTabs(windowId) {
  return new Promise((resolve) => {
    chrome.tabs.query({ windowId }, (tabs) => {
      if (chrome.runtime.lastError) {
        resolve([]);
        return;
      }
      resolve(tabs || []);
    });
  });
}

function updateTab(tabId, windowId, url) {
  return new Promise((resolve) => {
    chrome.tabs.update(tabId, { url, active: true }, (tab) => {
      if (chrome.runtime.lastError || !tab) {
        resolve(false);
        return;
      }
      chrome.windows.update(windowId, { focused: true }, () => resolve(!chrome.runtime.lastError));
    });
  });
}

function createIncognitoWindow(url) {
  return new Promise((resolve) => {
    chrome.windows.create({ url, incognito: true, focused: true }, async (window) => {
      if (chrome.runtime.lastError || !window?.id) {
        resolve({ ok: false });
        return;
      }
      const tabs = await queryWindowTabs(window.id);
      const activeTab = tabs.find((tab) => tab.active) || tabs[0];
      if (!activeTab) {
        resolve({ ok: false });
        return;
      }
      await saveTarget({ windowId: window.id, tabId: activeTab.id });
      resolve({ ok: true });
    });
  });
}

function isYouTubeTab(tab) {
  try { return new URL(tab.url).origin === "https://www.youtube.com"; } catch (e) { return false; }
}

async function findExistingTarget() {
  const saved = await getSavedTarget();
  if (saved?.windowId != null) {
    const window = (await getWindows()).find((candidate) => candidate.id === saved.windowId && candidate.incognito);
    if (window) {
      const tabs = await queryWindowTabs(window.id);
      const savedTab = tabs.find((tab) => tab.id === saved.tabId);
      if (savedTab) return { windowId: window.id, tabId: savedTab.id };
      const firstYouTubeTab = tabs.filter(isYouTubeTab).sort((a, b) => a.index - b.index)[0];
      if (firstYouTubeTab) return { windowId: window.id, tabId: firstYouTubeTab.id };
      const firstTab = tabs.sort((a, b) => a.index - b.index)[0];
      if (firstTab) return { windowId: window.id, tabId: firstTab.id };
    }
  }

  // Recover the same extension window if the service worker restarted or its stored ID expired.
  const windows = await getWindows();
  const window = windows
    .filter((candidate) => candidate.incognito && candidate.tabs?.some(isYouTubeTab))
    .sort((a, b) => Number(b.focused) - Number(a.focused))[0];
  const tab = window?.tabs?.filter(isYouTubeTab).sort((a, b) => a.index - b.index)[0];
  return window && tab ? { windowId: window.id, tabId: tab.id } : null;
}

async function openInReusedIncognitoWindow(url) {
  const target = await findExistingTarget();
  if (!target) return createIncognitoWindow(url);

  // Persist the exact tab so every later search navigates it instead of opening a new window.
  await saveTarget(target);
  const updated = await updateTab(target.tabId, target.windowId, url);
  if (updated) return { ok: true };

  // Keep using the same window if its original tab was closed; never create a second window as fallback.
  const tabs = await queryWindowTabs(target.windowId);
  const fallbackTab = tabs.find((tab) => tab.id !== target.tabId) || tabs[0];
  if (fallbackTab && await updateTab(fallbackTab.id, target.windowId, url)) {
    await saveTarget({ windowId: target.windowId, tabId: fallbackTab.id });
    return { ok: true };
  }
  return { ok: false };
}

chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message?.type !== "yst-open-incognito" || typeof message.url !== "string") return;

  let senderUrl;
  let targetUrl;
  try {
    senderUrl = new URL(sender.url);
    targetUrl = new URL(message.url);
  } catch (e) {
    sendResponse({ ok: false });
    return;
  }

  const youtubeOrigin = "https://www.youtube.com";
  if (senderUrl.origin !== youtubeOrigin || targetUrl.origin !== youtubeOrigin ||
      !["/watch", "/results"].includes(targetUrl.pathname)) {
    sendResponse({ ok: false });
    return;
  }

  const request = openQueue.then(() => openInReusedIncognitoWindow(targetUrl.href));
  openQueue = request.catch(() => ({ ok: false }));
  request.then(sendResponse, () => sendResponse({ ok: false }));
  return true;
});

(() => {
  const YOUTUBE_ORIGIN = "https://www.youtube.com";
  const SESSION_TERMS_KEY = "yst-session-description-terms";
  const SESSION_HISTORY_KEY = "yst-session-search-history";
  const LEGACY_TERMS_PREFIX = "yst-topic-description-terms:";
  const skipSelectors = [
    "button.ytp-skip-ad-button", "button.ytp-skip-ad-button-modern",
    "button.ytp-ad-skip-button", "button.ytp-ad-skip-button-modern",
    ".ytp-ad-skip-button-slot [role='button']", ".ytp-ad-skip-button-container [role='button']",
    ".ytp-ad-skip-button-slot button", ".ytp-ad-skip-button-container button",
    "button.videoAdUiSkipButton"
  ].join(",");
  const lastConnections = new Map();

  function isYouTubeUrl(value) {
    try { return new URL(value).origin === YOUTUBE_ORIGIN; } catch (e) { return false; }
  }

  function isYouTubeSender(sender) {
    return sender.id === chrome.runtime.id && sender.frameId === 0 &&
      Number.isInteger(sender.tab?.id) && isYouTubeUrl(sender.url);
  }

  function findSafeSkipButton() {
    const players = document.querySelectorAll(".html5-video-player, #movie_player");
    for (const player of players) {
      for (const button of player.querySelectorAll(skipSelectors)) {
        if (!(button instanceof HTMLElement) || button.disabled ||
            button.getAttribute("aria-disabled") === "true" || button.closest("[hidden], [inert]") ||
            !button.getClientRects().length) continue;
        // The dedicated Skip button also identifies an ad when YouTube omits
        // the player's ad-showing class in some layouts.
        const adState = player.matches(".ad-showing, .ad-interrupting, .ad-created");
        const skipControl = button.matches("button.ytp-skip-ad-button, button.ytp-skip-ad-button-modern, button.ytp-ad-skip-button, button.ytp-ad-skip-button-modern, button.videoAdUiSkipButton") ||
          button.closest(".ytp-ad-skip-button-slot, .ytp-ad-skip-button-container");
        if (!adState && !skipControl) continue;
        const style = window.getComputedStyle(button);
        if (style.visibility === "hidden" || style.display === "none" || style.opacity === "0" ||
            (button.checkVisibility && !button.checkVisibility({ checkVisibilityCSS: true }))) continue;
        const rect = button.getBoundingClientRect();
        const hit = document.elementFromPoint(rect.left + rect.width / 2, rect.top + rect.height / 2);
        if (hit && button.contains(hit)) return button;
      }
    }
    return null;
  }

  function getSafeSkipPoint() {
    const button = findSafeSkipButton();
    if (!button) return null;
    const rect = button.getBoundingClientRect();
    return { x: rect.left + rect.width / 2, y: rect.top + rect.height / 2 };
  }

  async function verifyYouTubeTab(tabId) {
    const tab = await chrome.tabs.get(tabId);
    if (!isYouTubeUrl(tab.url)) throw new Error("Tab is no longer on YouTube");
    return tab;
  }

  function reserveConnection(tabId) {
    const now = Date.now();
    if (now - (lastConnections.get(tabId) || 0) < 5000) return false;
    lastConnections.set(tabId, now);
    return true;
  }

  function cleanTopic(value) {
    return typeof value === "string" ? value.trim().replace(/\s+/g, " ").slice(0, 80).toLocaleLowerCase() : "";
  }

  function cleanWords(value) {
    return [...new Set((Array.isArray(value) ? value : [])
      .filter((word) => typeof word === "string")
      .map((word) => word.toLocaleLowerCase().trim())
      .filter((word) => /^[\p{L}\p{N}-]{4,40}$/u.test(word)))].slice(0, 36);
  }

  function installBackgroundGuards() {
    let writes = Promise.resolve();
    const queueWrite = (action) => {
      const result = writes.then(action);
      writes = result.catch(() => {});
      return result;
    };

    // Remove old persistent copies. Keep them for this session only if Incognito is open.
    const ready = queueWrite(async () => {
      const local = await chrome.storage.local.get(null);
      const keys = Object.keys(local).filter((key) => key.startsWith(LEGACY_TERMS_PREFIX));
      if (!keys.length) return;
      const windows = await chrome.windows.getAll({});
      if (windows.some((window) => window.incognito)) {
        const saved = await chrome.storage.session.get(SESSION_TERMS_KEY);
        const topics = saved[SESSION_TERMS_KEY] || {};
        for (const key of keys.slice(-100)) {
          const topic = cleanTopic(key.slice(LEGACY_TERMS_PREFIX.length));
          if (topic) topics["topic:" + topic] = cleanWords(local[key]);
        }
        await chrome.storage.session.set({ [SESSION_TERMS_KEY]: topics });
      }
      await chrome.storage.local.remove(keys);
    });
    ready.catch(() => {});

    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (!["yst-session-terms-get", "yst-session-terms-save", "yst-session-history-save"].includes(message?.type)) return;
      if (!isYouTubeSender(sender)) { sendResponse({ ok: false }); return; }
      const topic = cleanTopic(message.topic);
      if (!topic) { sendResponse({ ok: false }); return; }
      if (message.type === "yst-session-terms-save") {
        let page;
        try { page = new URL(sender.url); } catch (e) { sendResponse({ ok: false }); return; }
        if (page.pathname !== "/results" || cleanTopic(page.searchParams.get("yst_topic")) !== topic) {
          sendResponse({ ok: false });
          return;
        }
      }
      ready.then(() => queueWrite(async () => {
        const saved = await chrome.storage.session.get([SESSION_TERMS_KEY, SESSION_HISTORY_KEY]);
        const topics = saved[SESSION_TERMS_KEY] || {};
        const histories = saved[SESSION_HISTORY_KEY] || {};
        const key = "topic:" + topic;
        if (message.type === "yst-session-terms-get") {
          return { ok: true, terms: cleanWords(topics[key]), history: Array.isArray(histories[key]) ? histories[key] : [] };
        }
        if (message.type === "yst-session-history-save") {
          const query = typeof message.query === "string" ? message.query.slice(0, 240) : "";
          if (!query || !query.toLocaleLowerCase().includes(topic)) return { ok: false };
          const previous = Array.isArray(histories[key]) ? histories[key] : [];
          delete histories[key];
          histories[key] = [...previous.filter((item) => typeof item === "string" && item !== query), query].slice(-256);
          for (const oldKey of Object.keys(histories).slice(0, Math.max(0, Object.keys(histories).length - 100))) delete histories[oldKey];
          await chrome.storage.session.set({ [SESSION_HISTORY_KEY]: histories });
          return { ok: true };
        }
        const words = cleanWords([...cleanWords(message.terms), ...cleanWords(topics[key])]);
        delete topics[key];
        topics[key] = words;
        for (const oldKey of Object.keys(topics).slice(0, Math.max(0, Object.keys(topics).length - 100))) delete topics[oldKey];
        await chrome.storage.session.set({ [SESSION_TERMS_KEY]: topics });
        return { ok: true };
      })).then(sendResponse, () => sendResponse({ ok: false }));
      return true;
    });

    chrome.windows.onRemoved.addListener(() => {
      queueWrite(async () => {
        const windows = await chrome.windows.getAll({});
        if (!windows.some((window) => window.incognito)) await chrome.storage.session.remove([SESSION_TERMS_KEY, SESSION_HISTORY_KEY]);
      }).catch(() => {});
    });
    chrome.tabs.onRemoved.addListener((tabId) => lastConnections.delete(tabId));
  }

  globalThis.YSTSecurity = Object.freeze({
    isYouTubeSender, findSafeSkipButton, getSafeSkipPoint,
    verifyYouTubeTab, reserveConnection, installBackgroundGuards
  });
})();

(() => {
  const ROOT = document.documentElement;
  const PREVIEW_MODE = ROOT.hasAttribute("data-yst-preview");
  const REDUCED_MOTION = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  let hidden = true; // default: Shorts hidden
  let controlsChanged = false;
  let autoSkipAds = false;
  const skipClickTimes = new WeakMap();

  let skipRequestPending = false;
  let skipRetryAfter = 0;
  function skipAvailableAd() {
    if (!autoSkipAds || skipRequestPending || Date.now() < skipRetryAfter) return;
    const button = YSTSecurity.findSafeSkipButton();
    if (!button) return;
    const now = Date.now();
    if (now - (skipClickTimes.get(button) || 0) < 5500) return;
    skipClickTimes.set(button, now);
    skipRequestPending = true;
    chrome.runtime.sendMessage({ type: "yst-skip-ad-mouse" }, (response) => {
      skipRequestPending = false;
      const error = chrome.runtime.lastError;
      const control = document.getElementById("yst-auto-skip");
      if (error || !response?.ok) {
        skipRetryAfter = Date.now() + 10000;
        if (control) control.dataset.lastSkipError = error?.message || response?.error || "Mouse input failed";
      } else if (control) {
        delete control.dataset.lastSkipError;
        control.dataset.lastSkipClick = new Date().toISOString();
      }
    });
  }

  if (typeof chrome !== "undefined" && chrome.runtime?.onMessage) {
    chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
      if (message?.type !== "yst-get-skip-point" || sender.id !== chrome.runtime.id) return;
      sendResponse(autoSkipAds ? YSTSecurity.getSafeSkipPoint() : null);
    });
  }

  let skipCheckScheduled = false;
  function scheduleSkipCheck() {
    if (!autoSkipAds || skipCheckScheduled) return;
    skipCheckScheduled = true;
    queueMicrotask(() => {
      skipCheckScheduled = false;
      skipAvailableAd();
    });
  }
  function cycleButtonFont(btn) {
    const mode = ((Number(btn.dataset.ystFontMode) || 0) + 1) % 2;
    btn.dataset.ystFontMode = String(mode);
    btn.classList.toggle("yst-font-instrument", mode === 1);
  }

  function cycleTopicFont() {
    const input = document.getElementById("yst-topic-input");
    if (!input) return;
    const mode = ((Number(input.dataset.ystFontMode) || 0) + 1) % 2;
    input.dataset.ystFontMode = String(mode);
    input.classList.toggle("yst-font-instrument", mode === 1);
    resizeTopicInput(input);
  }

  function resizeTopicInput(input = document.getElementById("yst-topic-input")) {
    if (!input) return;
    const styles = window.getComputedStyle(input);
    const canvas = document.createElement("canvas");
    const context = canvas.getContext("2d");
    if (!context) return;
    context.font = `${styles.fontStyle} ${styles.fontWeight} ${styles.fontSize} ${styles.fontFamily}`;
    const textWidth = context.measureText(input.value || input.placeholder).width;
    const letterSpacing = Number.parseFloat(styles.letterSpacing) || 0;
    const extraWidth = parseFloat(styles.paddingLeft) + parseFloat(styles.paddingRight)
      + parseFloat(styles.borderLeftWidth) + parseFloat(styles.borderRightWidth)
      + Math.max(0, letterSpacing * (input.value || input.placeholder).length) + 24;
    const availableWidth = Math.max(112, window.innerWidth - 198);
    const width = Math.min(availableWidth, Math.max(112, Math.ceil(textWidth + extraWidth)));
    input.style.width = `${width}px`;
  }

  function animatePress(btn) {
    if (REDUCED_MOTION) return;
    btn.animate(
      [
        { transform: "scale(1)" },
        { transform: "scale(0.96)", offset: 0.4 },
        { transform: "scale(1)" }
      ],
      { duration: 180, easing: "ease-out" }
    );
  }

  function apply() {
    ROOT.classList.toggle("yst-hide", hidden);
    const btn = document.getElementById("yst-button");
    if (btn) {
      // EDIT SHORTS BUTTON WORDS here. Change these labels to rename the button.
      btn.textContent = hidden ? "Shorts: Hidden" : "Shorts: Shown";
      btn.classList.toggle("yst-off", !hidden);
      btn.title = hidden ? "Click to show Shorts" : "Click to hide Shorts";
    }
    const skipButton = document.getElementById("yst-auto-skip");
    if (skipButton) {
      skipButton.textContent = `Skip Ads: ${autoSkipAds ? "On" : "Off"}`;
      skipButton.setAttribute("aria-pressed", String(autoSkipAds));
      skipButton.classList.toggle("yst-off", !autoSkipAds);
      skipButton.title = autoSkipAds ? "Turn ad skipping off" : "Turn ad skipping on";
    }
  }

  const TOPIC_QUERY_HISTORY_KEY = "yst-topic-query-history";

  // Remove old extension history from the YouTube page's session storage.
  try {
    for (let index = sessionStorage.length - 1; index >= 0; index -= 1) {
      const key = sessionStorage.key(index);
      if (key?.startsWith(TOPIC_QUERY_HISTORY_KEY + ":")) sessionStorage.removeItem(key);
    }
  } catch (e) {}

  function getSavedTopicData(topic) {
    return new Promise((resolve) => {
      if (typeof chrome === "undefined" || !chrome.runtime?.sendMessage) {
        resolve({ terms: [], history: [] });
        return;
      }
      chrome.runtime.sendMessage({ type: "yst-session-terms-get", topic }, (result) => {
        if (chrome.runtime.lastError) { resolve({ terms: [], history: [] }); return; }
        resolve({
          terms: Array.isArray(result?.terms) ? result.terms : [],
          history: Array.isArray(result?.history) ? result.history : []
        });
      });
    });
  }

  async function getTopicSearchQuery(topic) {
    const cleanTopic = YSTKeywordSearch.normalizeKeyword(topic);
    if (!cleanTopic) return null;
    const { terms, history } = await getSavedTopicData(cleanTopic);
    const selectedQuery = YSTKeywordSearch.generateRandomQuery(cleanTopic, history, terms);
    if (!selectedQuery) return null;
    if (typeof chrome !== "undefined" && chrome.runtime?.sendMessage) {
      chrome.runtime.sendMessage({ type: "yst-session-history-save", topic: cleanTopic, query: selectedQuery }, () => {
        void chrome.runtime.lastError;
      });
    }
    return selectedQuery;
  }

  const descriptionStopWords = new Set((
    "about after again also and are because been before being between both but can could did does doing down during each from had has have having here how into its just more most much near only other our out over same some such than that the their them then there these they this those through too under until upon very was were what when where which while who why will with without would you your using used video videos official watch welcome channel subscribe youtube"
  ).split(/\s+/));

  let lastHarvestSignature = "";
  function saveTermsFromResultDescriptions() {
    if (location.pathname !== "/results" || typeof chrome === "undefined" || !chrome.runtime?.sendMessage) return;
    const params = new URLSearchParams(location.search);
    const topic = YSTKeywordSearch.normalizeKeyword(params.get("yst_topic"));
    if (!topic) return;

    const resultCards = [...document.querySelectorAll("ytd-video-renderer, yt-lockup-view-model")].slice(0, 6);
    const descriptions = resultCards.map((card) => {
      const node = card.querySelector("#description-text, .metadata-snippet-text, [id*=description-text]");
      return node?.textContent?.trim() || "";
    }).filter(Boolean);
    if (descriptions.length < 2) return;

    const topicWords = new Set(topic.toLocaleLowerCase().split(/\s+/));
    const frequencies = new Map();
    for (const description of descriptions) {
      const words = description.toLocaleLowerCase().match(/[\p{L}][\p{L}\p{N}'-]{3,}/gu) || [];
      for (const word of words) {
        const cleanWord = word.replace(/^['-]+|['-]+$/g, "");
        if (cleanWord.length < 4 || descriptionStopWords.has(cleanWord) || topicWords.has(cleanWord)) continue;
        frequencies.set(cleanWord, (frequencies.get(cleanWord) || 0) + 1);
      }
    }
    const terms = [...frequencies.entries()]
      .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
      .slice(0, 24)
      .map(([word]) => word);
    if (!terms.length) return;

    const signature = JSON.stringify([topic, terms]);
    if (signature === lastHarvestSignature) return;
    lastHarvestSignature = signature;
    chrome.runtime.sendMessage({ type: "yst-session-terms-save", topic, terms }, (result) => {
      if (chrome.runtime.lastError || !result?.ok) lastHarvestSignature = "";
    });
  }

  let descriptionHarvestScheduled = false;
  function scheduleDescriptionHarvest() {
    if (descriptionHarvestScheduled) return;
    descriptionHarvestScheduled = true;
    window.setTimeout(() => {
      descriptionHarvestScheduled = false;
      saveTermsFromResultDescriptions();
    }, 500);
  }

  function isYouTubePage() {
    return PREVIEW_MODE || location.hostname === "www.youtube.com";
  }

  function openInIncognito(url, control) {
    let target;
    try { target = new URL(url, location.origin); } catch (e) {
      control.title = "Could not open this YouTube page";
      return;
    }
    if (target.origin !== "https://www.youtube.com") {
      control.title = "Only YouTube pages can be opened here";
      return;
    }
    if (!chrome?.runtime?.sendMessage) {
      control.title = "Reload the extension to open Incognito videos";
      return;
    }
    chrome.runtime.sendMessage({ type: "yst-open-incognito", url: target.href }, (response) => {
      const error = chrome.runtime.lastError;
      if (error || !response?.ok) {
        control.title = "Enable Allow in Incognito in this extension's details, then try again";
        return;
      }
    });
  }

  function addTopicControls() {
    let controls = document.getElementById("yst-topic-controls");
    if (!isYouTubePage()) {
      controls?.remove();
      return;
    }
    if (controls || !document.body) return;

    controls = document.createElement("div");
    controls.id = "yst-topic-controls";

    const input = document.createElement("input");
    input.id = "yst-topic-input";
    input.type = "search";
    // EDIT TOPIC INPUT WORDS here: placeholder, accessible label, and help text.
    input.placeholder = "Topic:";
    input.maxLength = 80;
    input.autocomplete = "off";
    input.setAttribute("aria-label", "Topic to search YouTube videos");
    input.title = "Enter a topic to search YouTube videos";
    input.addEventListener("input", () => resizeTopicInput(input));

    const button = document.createElement("button");
    button.id = "yst-topic-button";
    button.type = "button";
    // EDIT TOPIC BUTTON WORDS here: this is the label shown on the button.
    button.textContent = "Random Videos";
    button.title = "Show this topic’s YouTube results in Incognito";

    function startTopicPick() {
      const topic = input.value.trim();
      if (!topic) {
        input.focus();
        input.title = "Type a topic first";
        return;
      }
      if (PREVIEW_MODE) {
        button.title = "Topic search runs on YouTube, not in this styling preview";
        return;
      }
      getTopicSearchQuery(topic).then((searchQuery) => {
        if (!searchQuery) return;
        const searchParams = new URLSearchParams({ search_query: searchQuery, yst_topic: topic });
        openInIncognito(`/results?${searchParams.toString()}`, button);
      });
    }

    button.addEventListener("click", () => {
      animatePress(button);
      cycleButtonFont(button);
      cycleTopicFont();
      startTopicPick();
    });
    input.addEventListener("keydown", (event) => {
      if (event.key === "Enter") {
        event.preventDefault();
        cycleButtonFont(button);
        cycleTopicFont();
        startTopicPick();
      }
    });

    controls.append(input, button);
    document.body.appendChild(controls);
    resizeTopicInput(input);
    document.fonts?.ready.then(() => resizeTopicInput(input));
  }

  function updateControlsToggle(collapsed) {
    ROOT.classList.toggle("yst-controls-collapsed", collapsed);
    const toggle = document.getElementById("yst-controls-toggle");
    if (!toggle) return;
    toggle.classList.toggle("yst-is-collapsed", collapsed);
    toggle.setAttribute("aria-expanded", String(!collapsed));
    toggle.setAttribute("aria-label", collapsed ? "Show extension controls" : "Hide extension controls");
    toggle.title = collapsed
      ? "Drag to move; click to show extension controls"
      : "Drag to move; click to hide extension controls";
  }

  function addControlsToggle() {
    let toggle = document.getElementById("yst-controls-toggle");
    if (toggle || !document.body) return;

    toggle = document.createElement("button");
    toggle.id = "yst-controls-toggle";
    toggle.type = "button";
    // EDIT SHOW/HIDE TOGGLE WORDS here: symbols and accessibility text for both states.
    const symbol = document.createElement("span");
    symbol.className = "yst-toggle-symbol";
    symbol.setAttribute("aria-hidden", "true");
    toggle.appendChild(symbol);
    toggle.setAttribute("aria-expanded", "true");
    toggle.setAttribute("aria-label", "Hide extension controls");
    toggle.setAttribute("aria-description", "Drag to move this toggle anywhere on screen.");
    toggle.title = "Drag to move; click to hide extension controls";

    const positionKey = "yst-controls-toggle-position";
    let savedPosition = null;
    let pointerStart = null;
    let didDrag = false;
    let suppressClick = false;
    let userMovedToggle = false;

    function bounds() {
      return {
        maxLeft: Math.max(0, window.innerWidth - toggle.offsetWidth - 8),
        maxTop: Math.max(0, window.innerHeight - toggle.offsetHeight - 8)
      };
    }

    function setPosition(left, top) {
      const limits = bounds();
      const clampedLeft = Math.max(8, Math.min(limits.maxLeft, left));
      const clampedTop = Math.max(8, Math.min(limits.maxTop, top));
      toggle.classList.add("yst-custom-position");
      toggle.style.left = `${clampedLeft}px`;
      toggle.style.top = `${clampedTop}px`;
      toggle.style.right = "auto";
      toggle.style.bottom = "auto";
      savedPosition = {
        x: limits.maxLeft ? clampedLeft / limits.maxLeft : 0,
        y: limits.maxTop ? clampedTop / limits.maxTop : 0
      };
    }

    function applySavedPosition() {
      if (!savedPosition) return;
      const limits = bounds();
      setPosition(savedPosition.x * limits.maxLeft, savedPosition.y * limits.maxTop);
    }

    function storePosition() {
      if (typeof chrome === "undefined" || !chrome.storage?.local) return;
      chrome.storage.local.set({ [positionKey]: savedPosition });
    }

    if (typeof chrome !== "undefined" && chrome.storage?.local) {
      chrome.storage.local.get(positionKey, (result) => {
        const position = result?.[positionKey];
        if (!userMovedToggle && Number.isFinite(position?.x) && Number.isFinite(position?.y)) {
          savedPosition = { x: Math.max(0, Math.min(1, position.x)), y: Math.max(0, Math.min(1, position.y)) };
          applySavedPosition();
        }
      });
    }

    window.addEventListener("resize", applySavedPosition);

    toggle.addEventListener("pointerdown", (event) => {
      if (event.button !== 0) return;
      const rect = toggle.getBoundingClientRect();
      pointerStart = {
        pointerId: event.pointerId,
        clientX: event.clientX,
        clientY: event.clientY,
        // Use the visible position so removing the collapse animation cannot snap the toggle.
        left: rect.left,
        top: rect.top
      };
      didDrag = false;
      toggle.setPointerCapture(event.pointerId);
    });

    toggle.addEventListener("pointermove", (event) => {
      if (!pointerStart || event.pointerId !== pointerStart.pointerId) return;
      const deltaX = event.clientX - pointerStart.clientX;
      const deltaY = event.clientY - pointerStart.clientY;
      if (!didDrag && Math.hypot(deltaX, deltaY) < 4) return;
      didDrag = true;
      userMovedToggle = true;
      toggle.classList.add("yst-dragging");
      event.preventDefault();
      setPosition(pointerStart.left + deltaX, pointerStart.top + deltaY);
    });

    function finishPointer(event) {
      if (!pointerStart || event.pointerId !== pointerStart.pointerId) return;
      if (didDrag) {
        suppressClick = true;
        storePosition();
        window.setTimeout(() => { suppressClick = false; }, 0);
      }
      pointerStart = null;
      toggle.classList.remove("yst-dragging");
      if (toggle.hasPointerCapture(event.pointerId)) toggle.releasePointerCapture(event.pointerId);
    }

    toggle.addEventListener("pointerup", finishPointer);
    toggle.addEventListener("pointercancel", finishPointer);

    toggle.addEventListener("click", (event) => {
      if (suppressClick) {
        event.preventDefault();
        event.stopImmediatePropagation();
        return;
      }
      cycleButtonFont(toggle);
      cycleTopicFont();
      controlsChanged = true;
      const collapsed = !ROOT.classList.contains("yst-controls-collapsed");
      ROOT.classList.add("yst-controls-ready");
      updateControlsToggle(collapsed);
      if (typeof chrome !== "undefined" && chrome.storage?.local) {
        chrome.storage.local.set({ controlsCollapsed: collapsed });
      }
    });
    document.body.appendChild(toggle);
    updateControlsToggle(ROOT.classList.contains("yst-controls-collapsed"));
  }

  function addGoogleFontLinks() {
    if (!document.head) return;
    const links = [
      { id: "yst-font-preconnect-google", rel: "preconnect", href: "https://fonts.googleapis.com" },
      { id: "yst-font-preconnect-gstatic", rel: "preconnect", href: "https://fonts.gstatic.com", crossOrigin: "anonymous" },
      { id: "yst-font-jetbrains-mono", rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=JetBrains+Mono:ital,wght@0,100..800;1,100..800&display=swap" },
      { id: "yst-font-instrument-serif", rel: "stylesheet", href: "https://fonts.googleapis.com/css2?family=Instrument+Serif&display=swap" }
    ];
    for (const item of links) {
      if (document.getElementById(item.id)) continue;
      const link = document.createElement("link");
      link.id = item.id;
      link.rel = item.rel;
      link.href = item.href;
      if (item.crossOrigin) link.crossOrigin = item.crossOrigin;
      document.head.appendChild(link);
    }
  }

  function addButton() {
    if (!document.body) return;
    addGoogleFontLinks();
    let btn = document.getElementById("yst-button");
    if (!btn) {
      // Built with createElement because YouTube blocks innerHTML
      btn = document.createElement("button");
      btn.id = "yst-button";
      btn.type = "button";
      btn.addEventListener("click", () => {
        animatePress(btn);
        cycleButtonFont(btn);
        cycleTopicFont();
        hidden = !hidden;
        try { chrome.storage.local.set({ shortsHidden: hidden }); } catch (e) {}
        apply();
      });
      document.body.appendChild(btn);
    }
    if (!document.getElementById("yst-auto-skip")) {
      const skipButton = document.createElement("button");
      skipButton.id = "yst-auto-skip";
      skipButton.type = "button";
      skipButton.addEventListener("click", () => {
        animatePress(skipButton);
        cycleButtonFont(skipButton);
        autoSkipAds = !autoSkipAds;
        try { chrome.storage.local.set({ autoSkipAds }); } catch (e) {}
        apply();
        scheduleSkipCheck();
      });
      document.body.appendChild(skipButton);
    }
    addTopicControls();
    addControlsToggle();
    apply();
  }

  // Redirect Shorts player pages to the normal watch page when hidden
  function maybeRedirect() {
    if (!hidden) return;
    const m = location.pathname.match(/^\/shorts\/([\w-]+)/);
    if (m) location.replace("/watch?v=" + m[1]);
  }

  try {
    chrome.storage.local.get(["shortsHidden", "autoSkipAds", "controlsCollapsed"], (res) => {
      if (!controlsChanged && typeof res.controlsCollapsed === "boolean") {
        updateControlsToggle(res.controlsCollapsed);
      }
      if (typeof res.shortsHidden === "boolean") hidden = res.shortsHidden;
      autoSkipAds = res.autoSkipAds !== false;
      apply();
      maybeRedirect();
      scheduleSkipCheck();
    });
    chrome.storage.onChanged.addListener((changes, area) => {
      if (area !== "local" || (!changes.shortsHidden && !changes.autoSkipAds)) return;
      if (typeof changes.shortsHidden?.newValue === "boolean") hidden = changes.shortsHidden.newValue;
      if (typeof changes.autoSkipAds?.newValue === "boolean") autoSkipAds = changes.autoSkipAds.newValue;
      apply();
      scheduleSkipCheck();
    });
  } catch (e) { apply(); }

  // Apply immediately to avoid a flash of Shorts
  apply();

  // YouTube is a single-page app, so re-check on navigation
  window.addEventListener("yt-navigate-finish", () => {
    addButton();
    maybeRedirect();
    scheduleDescriptionHarvest();
  });
  document.addEventListener("DOMContentLoaded", addButton);
  new MutationObserver(addButton).observe(ROOT, { childList: true, subtree: false });
  new MutationObserver(scheduleDescriptionHarvest).observe(ROOT, { childList: true, subtree: true });
  new MutationObserver(scheduleSkipCheck).observe(ROOT, {
    childList: true, subtree: true, attributes: true,
    attributeFilter: ["class", "style", "disabled", "hidden", "aria-label", "aria-hidden", "aria-disabled"]
  });
  window.setInterval(skipAvailableAd, 500);
  scheduleDescriptionHarvest();
  addButton();
})();

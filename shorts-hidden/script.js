const pageTwoSheet = document.querySelector(".page-two-sheet");
if (pageTwoSheet && "IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
  pageTwoSheet.classList.add("slide-pending");
  const sheetObserver = new IntersectionObserver(([entry]) => {
    if (!entry.isIntersecting) return;
    pageTwoSheet.classList.add("slide-entered");
    sheetObserver.disconnect();
  }, { threshold: 0 });
  sheetObserver.observe(pageTwoSheet);
}

const footerPanel = document.querySelector(".site-footer");
const workDate = document.querySelector("#work-date");
if (workDate) {
  const updateWorkDate = () => {
    const now = new Date();
    workDate.dateTime = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-${String(now.getDate()).padStart(2, "0")}`;
    workDate.textContent = new Intl.DateTimeFormat("en-US", { month: "short", day: "numeric", year: "numeric" }).format(now);
  };
  updateWorkDate();
  window.setInterval(updateWorkDate, 60_000);
}
if (footerPanel) {
  let previousScrollY = window.scrollY;
  let scrollEndTimer;
  window.addEventListener("scroll", () => {
    const currentScrollY = window.scrollY;
    document.body.classList.toggle("scrolling-up", currentScrollY < previousScrollY);
    document.body.classList.toggle("scrolling-down", currentScrollY > previousScrollY);
    document.body.classList.add("is-scrolling");
    window.clearTimeout(scrollEndTimer);
    scrollEndTimer = window.setTimeout(() => document.body.classList.remove("is-scrolling"), 140);
    previousScrollY = currentScrollY;
  }, { passive: true });
}

const losAngelesTime = document.querySelector("#los-angeles-time");
const losAngelesWeather = document.querySelector("#los-angeles-weather");
if (losAngelesTime) {
  const updateLosAngelesTime = () => {
    const now = new Date();
    losAngelesTime.dateTime = now.toISOString();
    losAngelesTime.textContent = new Intl.DateTimeFormat("en-US", {
      timeZone: "America/Los_Angeles",
      hour: "numeric",
      minute: "2-digit",
      timeZoneName: "short"
    }).format(now);
  };
  updateLosAngelesTime();
  window.setInterval(updateLosAngelesTime, 30_000);
}

if (losAngelesWeather) {
  const weatherDescriptions = {
    0: "Clear sky", 1: "Mostly clear", 2: "Partly cloudy", 3: "Overcast",
    45: "Fog", 48: "Freezing fog", 51: "Light drizzle", 53: "Drizzle", 55: "Heavy drizzle",
    56: "Light freezing drizzle", 57: "Freezing drizzle", 61: "Light rain", 63: "Rain", 65: "Heavy rain",
    66: "Light freezing rain", 67: "Freezing rain", 71: "Light snow", 73: "Snow", 75: "Heavy snow",
    77: "Snow grains", 80: "Light rain showers", 81: "Rain showers", 82: "Heavy rain showers",
    85: "Light snow showers", 86: "Snow showers", 95: "Thunderstorm", 96: "Thunderstorm with hail", 99: "Thunderstorm with heavy hail"
  };
  // Weather data source: Open-Meteo, https://open-meteo.com/ (CC BY 4.0).
  const updateFromOpenMeteo = async () => {
    const response = await fetch("https://api.open-meteo.com/v1/forecast?latitude=34.0522&longitude=-118.2437&current=temperature_2m,weather_code&temperature_unit=fahrenheit&timezone=America%2FLos_Angeles", {
      signal: AbortSignal.timeout(10000)
    });
    if (!response.ok) throw new Error("Weather request failed");
    const { current } = await response.json();
    if (!current || !Number.isFinite(current.temperature_2m) || !Number.isFinite(current.weather_code)) {
      throw new Error("Weather data missing");
    }
    losAngelesWeather.textContent = `${weatherDescriptions[current.weather_code] || "Current conditions"} · ${Math.round(current.temperature_2m)}°F`;
  };
  const updateLosAngelesWeather = async () => {
    try {
      await updateFromOpenMeteo();
      return;
    } catch {
    }
    try {
      const pointResponse = await fetch("https://api.weather.gov/points/34.0522,-118.2437", {
        headers: { Accept: "application/geo+json" },
        cache: "no-store"
      });
      if (!pointResponse.ok) throw new Error("Weather location request failed");
      const pointData = await pointResponse.json();
      const stationsResponse = await fetch(pointData.properties.observationStations, {
        headers: { Accept: "application/geo+json" },
        cache: "no-store"
      });
      if (!stationsResponse.ok) throw new Error("Weather stations request failed");
      const stationsData = await stationsResponse.json();
      const stationId = stationsData.features?.[0]?.properties?.stationIdentifier;
      if (!stationId) throw new Error("No nearby weather station found");
      const observationResponse = await fetch(`https://api.weather.gov/stations/${stationId}/observations/latest`, {
        headers: { Accept: "application/geo+json" },
        cache: "no-store"
      });
      if (!observationResponse.ok) throw new Error("Current weather request failed");
      const observationData = await observationResponse.json();
      const current = observationData.properties;
      const tempC = current.temperature?.value;
      const temperature = Number.isFinite(tempC) ? ` · ${Math.round(tempC * 9 / 5 + 32)}°F` : "";
      losAngelesWeather.textContent = `${current.textDescription || "Current conditions"}${temperature}`;
    } catch {
      losAngelesWeather.textContent = "Weather unavailable";
    }
  };
  updateLosAngelesWeather();
  window.setInterval(updateLosAngelesWeather, 15 * 60_000);
}

// Interactive landing-page sample of the extension's three real controls.

const bauhausPalette = ["#E62117", "#A80F12", "#B20D10", "#111111", "#85807D"];
const landingBauhausPalette = ["#202222", "#2f68b7", "#73c080", "#da0000", "#e794cb", "#f4c600"];
function randomBauhausColor(previousColor, palette = bauhausPalette) {
  const choices = palette.filter((color) => color !== previousColor);
  return choices[Math.floor(Math.random() * choices.length)];
}

const landingHeading = document.querySelector(".first-page-underlay h1");
const landingUnderlay = document.querySelector(".first-page-underlay");
if (landingUnderlay && "ResizeObserver" in window) {
  const syncUnderlayHeight = () => {
    landingUnderlay.style.setProperty("--underlay-height", `${landingUnderlay.offsetHeight}px`);
  };
  syncUnderlayHeight();
  new ResizeObserver(syncUnderlayHeight).observe(landingUnderlay);
}
if (landingHeading) {
  let previousHiddenColor;
  const hiddenLetters = [];
  const landingMarkers = [...document.querySelectorAll(".underlay-tiles > div")];
  for (const marker of landingMarkers) {
    const color = randomBauhausColor(marker.dataset.bauhausColor, landingBauhausPalette);
    marker.dataset.bauhausColor = color;
    marker.style.setProperty("--marker-color", color);
  }
  landingHeading.setAttribute("aria-label", landingHeading.textContent.trim().replace(/\s+/g, " "));
  const textNodes = [];
  const textWalker = document.createTreeWalker(landingHeading, NodeFilter.SHOW_TEXT);
  while (textWalker.nextNode()) textNodes.push(textWalker.currentNode);
  for (const textNode of textNodes) {
    const replacement = document.createDocumentFragment();
    for (const character of textNode.textContent) {
      if (/\s/.test(character)) {
        replacement.append(document.createTextNode(character));
        continue;
      }
      const letter = document.createElement("span");
      letter.className = "landing-heading-letter";
      letter.setAttribute("aria-hidden", "true");
      letter.textContent = character;
      if (textNode.parentElement.closest("em") && /\p{L}/u.test(character)) {
        previousHiddenColor = randomBauhausColor(previousHiddenColor, landingBauhausPalette);
        letter.style.color = previousHiddenColor;
        letter.dataset.bauhausColor = previousHiddenColor;
        hiddenLetters.push(letter);
      }
      let restoreTimer;
      letter.addEventListener("pointerenter", () => {
        window.clearTimeout(restoreTimer);
        letter.classList.add("is-hidden");
      });
      letter.addEventListener("pointerleave", () => {
        window.clearTimeout(restoreTimer);
        restoreTimer = window.setTimeout(() => letter.classList.remove("is-hidden"), 1000);
      });
      replacement.append(letter);
    }
    textNode.replaceWith(replacement);
  }
  if (hiddenLetters.length && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    window.setInterval(() => {
      if (document.hidden) return;
      for (const letter of hiddenLetters) {
        const color = randomBauhausColor(letter.dataset.bauhausColor, landingBauhausPalette);
        letter.dataset.bauhausColor = color;
        letter.style.color = color;
      }
    }, 1000);
    landingMarkers.forEach((marker, index) => {
      window.setInterval(() => {
        if (document.hidden) return;
        const color = randomBauhausColor(marker.dataset.bauhausColor, landingBauhausPalette);
        marker.dataset.bauhausColor = color;
        marker.style.setProperty("--marker-color", color);
      }, [2400, 3300, 3900][index]);
    });
  }
}

const livePreview = document.querySelector(".extension-live-preview");
const liveControls = document.querySelector("#extension-live-controls");
const liveToggle = document.querySelector("#extension-live-toggle");
const previewDragHand = document.querySelector("#preview-drag-hand");
const liveShorts = document.querySelector("#extension-live-shorts");
const liveAutoSkip = document.querySelector("#extension-live-auto-skip");
const liveTopic = document.querySelector("#extension-live-topic");
const liveRandom = document.querySelector("#extension-live-random");
const previewStatus = document.querySelector("#extension-preview-status > span");
const previewReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)");
function animatePreviewPress(button) {
  if (previewReducedMotion.matches || !button?.animate) return;
  button.animate(
    [
      { transform: "scale(1)" },
      { transform: "scale(0.96)", offset: 0.4 },
      { transform: "scale(1)" }
    ],
    { duration: 180, easing: "ease-out" }
  );
}
const cyclePreviewFont = (element) => {
  element.classList.toggle("yst-font-instrument");
};

// Keep the demo toggle inside the landing section while dragging.
const previewLanding = document.querySelector(".first-page-underlay");
let toggleDrag = null;
let suppressToggleClick = false;

function positionPreviewToggle(left, top) {
  if (!previewLanding || !liveToggle) return;
  const bounds = previewLanding.getBoundingClientRect();
  const maxLeft = Math.max(0, previewLanding.clientWidth - liveToggle.offsetWidth);
  const maxTop = Math.max(0, previewLanding.clientHeight - liveToggle.offsetHeight);
  liveToggle.style.left = `${Math.min(maxLeft, Math.max(0, left - bounds.left))}px`;
  liveToggle.style.top = `${Math.min(maxTop, Math.max(0, top - bounds.top))}px`;
}

let dragDemoStarted = false;
let dragDemoTimer;
let dragDemoInView = false;
let headlineAnimationComplete = false;

function stopDragDemo() {
  window.clearTimeout(dragDemoTimer);
  livePreview?.classList.remove("is-drag-demo");
}

function startDragDemo() {
  if (dragDemoStarted || previewReducedMotion.matches || !livePreview || !liveToggle || !previewDragHand) return;
  dragDemoStarted = true;
  livePreview.classList.add("is-drag-demo");
  dragDemoTimer = window.setTimeout(stopDragDemo, 2100);
}

function maybeStartDragDemo() {
  if (dragDemoInView && headlineAnimationComplete) window.setTimeout(startDragDemo, 1000);
}

if (livePreview && "IntersectionObserver" in window) {
  const dragDemoObserver = new IntersectionObserver((entries) => {
    if (!entries.some((entry) => entry.isIntersecting)) return;
    dragDemoObserver.disconnect();
    dragDemoInView = true;
    maybeStartDragDemo();
  }, { threshold: 0.35 });
  dragDemoObserver.observe(livePreview);
} else {
  dragDemoInView = true;
}

liveToggle?.addEventListener("pointerdown", (event) => {
  if (!event.isPrimary || event.button !== 0) return;
  stopDragDemo();
  suppressToggleClick = false;
  const rect = liveToggle.getBoundingClientRect();
  toggleDrag = {
    id: event.pointerId,
    x: event.clientX,
    y: event.clientY,
    left: rect.left,
    top: rect.top,
    moved: false
  };
  liveToggle.setPointerCapture(event.pointerId);
});

liveToggle?.addEventListener("pointermove", (event) => {
  if (!toggleDrag || event.pointerId !== toggleDrag.id) return;
  const dx = event.clientX - toggleDrag.x;
  const dy = event.clientY - toggleDrag.y;
  if (!toggleDrag.moved && Math.hypot(dx, dy) < 5) return;
  if (!toggleDrag.moved) {
    toggleDrag.moved = true;
    suppressToggleClick = true;
    livePreview.classList.remove("is-dropping", "is-rising");
    liveToggle.onanimationend = null;
    liveToggle.style.transform = "";
    if (!liveToggle.classList.contains("is-page-positioned")) {
      previewLanding.append(liveToggle);
      liveToggle.classList.add("is-page-positioned");
      liveToggle.setPointerCapture(event.pointerId);
    }
    liveToggle.classList.add("is-dragging");
  }
  positionPreviewToggle(toggleDrag.left + dx, toggleDrag.top + dy);
});

function finishPreviewDrag(event) {
  if (!toggleDrag || event.pointerId !== toggleDrag.id) return;
  toggleDrag = null;
  liveToggle.classList.remove("is-dragging");
  if (liveToggle.hasPointerCapture(event.pointerId)) {
    liveToggle.releasePointerCapture(event.pointerId);
  }
}
liveToggle?.addEventListener("pointerup", finishPreviewDrag);
liveToggle?.addEventListener("pointercancel", finishPreviewDrag);
liveToggle?.addEventListener("lostpointercapture", finishPreviewDrag);

window.addEventListener("resize", () => {
  if (!liveToggle?.classList.contains("is-page-positioned")) return;
  const rect = liveToggle.getBoundingClientRect();
  positionPreviewToggle(rect.left, rect.top);
});

liveToggle?.addEventListener("click", (event) => {
  stopDragDemo();
  if (suppressToggleClick && event.detail !== 0) {
    suppressToggleClick = false;
    event.preventDefault();
    return;
  }
  suppressToggleClick = false;
  const collapsed = !livePreview.classList.contains("is-collapsed");
  livePreview.classList.toggle("is-collapsed", collapsed);
  livePreview.classList.remove("is-dropping", "is-rising");
  if (liveToggle.classList.contains("is-page-positioned")) {
    liveToggle.style.transform = "";
  } else if (previewReducedMotion.matches) {
    liveToggle.style.transform = "translateY(0)";
  } else {
    livePreview.classList.add(collapsed ? "is-dropping" : "is-rising");
    liveToggle.onanimationend = () => {
      livePreview.classList.remove("is-dropping", "is-rising");
      liveToggle.style.transform = "";
      liveToggle.onanimationend = null;
    };
  }
  liveToggle.textContent = collapsed ? "+" : "−";
  liveToggle.setAttribute("aria-expanded", String(!collapsed));
  liveToggle.setAttribute("aria-label", collapsed ? "Show extension controls" : "Hide extension controls");
  cyclePreviewFont(liveToggle);
});

liveShorts?.addEventListener("click", () => {
  animatePreviewPress(liveShorts);
  const hidden = liveShorts.getAttribute("aria-pressed") !== "true";
  liveShorts.setAttribute("aria-pressed", String(hidden));
  liveShorts.textContent = hidden ? "Shorts: Hidden" : "Shorts: Shown";
  liveShorts.classList.toggle("is-off", !hidden);
  cyclePreviewFont(liveShorts);
  previewStatus.textContent = `Preview: Shorts are now ${hidden ? "hidden" : "shown"}.`;
});

liveAutoSkip?.addEventListener("click", () => {
  animatePreviewPress(liveAutoSkip);
  const enabled = liveAutoSkip.getAttribute("aria-pressed") !== "true";
  liveAutoSkip.setAttribute("aria-pressed", String(enabled));
  liveAutoSkip.textContent = `Skip Ads: ${enabled ? "On" : "Off"}`;
  liveAutoSkip.classList.toggle("is-off", !enabled);
  cyclePreviewFont(liveAutoSkip);
  previewStatus.textContent = `Preview: Automatic ad skipping is ${enabled ? "on" : "off"}.`;
});

liveTopic?.addEventListener("input", () => {
  liveTopic.style.width = `${Math.min(280, Math.max(112, liveTopic.scrollWidth + 20))}px`;
});

function previewTopicSearch() {
  animatePreviewPress(liveRandom);
  const topic = YSTKeywordSearch.normalizeKeyword(liveTopic.value);
  cyclePreviewFont(liveRandom);
  cyclePreviewFont(liveTopic);
  if (!topic) {
    previewStatus.textContent = "Type a topic to preview the random-video control.";
    liveTopic.focus();
    return;
  }
  const historyKey = `yst-preview-topic-history:${topic.toLocaleLowerCase()}`;
  let recentQueries = [];
  try {
    const savedHistory = JSON.parse(sessionStorage.getItem(historyKey) || "[]");
    if (Array.isArray(savedHistory)) recentQueries = savedHistory.filter((query) => typeof query === "string");
  } catch (e) {}
  const query = YSTKeywordSearch.generateRandomQuery(topic, recentQueries);
  if (!query) return;
  recentQueries.push(query);
  try {
    sessionStorage.setItem(historyKey, JSON.stringify(recentQueries.slice(-YSTKeywordSearch.getHistoryLimit(topic))));
  } catch (e) {}
  previewStatus.textContent = `Preview: the extension would search for “${query}” in Incognito.`;
}

liveRandom?.addEventListener("click", previewTopicSearch);
liveTopic?.addEventListener("keydown", (event) => {
  if (event.key === "Enter") previewTopicSearch();
});



// Prepare the same staggered letter animation for each headline.
function prepareDropHeading(heading) {
  const headingText = heading.innerText.replace(/\s+/g, " ").trim();
  heading.setAttribute("aria-label", headingText);
  const walker = document.createTreeWalker(heading, NodeFilter.SHOW_TEXT);
  const textNodes = [];
  while (walker.nextNode()) textNodes.push(walker.currentNode);
  let letterIndex = 0;
  for (const textNode of textNodes) {
    const fragment = document.createDocumentFragment();
    for (const character of Array.from(textNode.nodeValue)) {
      if (character === " ") {
        fragment.append(document.createTextNode(character));
        continue;
      }
      const letter = document.createElement("span");
      letter.className = "drop-letter";
      letter.setAttribute("aria-hidden", "true");
      letter.textContent = character;
      letter.style.setProperty("--drop-delay", `${letterIndex * 0.048}s`);
      letter.style.setProperty("--drop-duration", `${0.98 + (letterIndex % 4) * 0.05}s`);
      letter.style.setProperty("--drop-tilt", letterIndex % 2 ? "4deg" : "-4deg");
      letter.style.setProperty("--settle-tilt", letterIndex % 2 ? "-1deg" : "1deg");
      letter.style.setProperty("--mid-tilt", letterIndex % 2 ? "-.7deg" : ".7deg");
      fragment.append(letter);
      letterIndex += 1;
    }
    textNode.replaceWith(fragment);
  }
}

const dropHeading = document.querySelector(".first-page-underlay h1");
if (dropHeading) {
  prepareDropHeading(dropHeading);
  const letters = [...dropHeading.querySelectorAll(".drop-letter")];
  const finishHeadlineAnimation = () => {
    headlineAnimationComplete = true;
    maybeStartDragDemo();
  };
  if (previewReducedMotion.matches || !letters.length) {
    headlineAnimationComplete = true;
  } else {
    letters.at(-1).addEventListener("animationend", (event) => {
      if (event.animationName === "letter-drop") finishHeadlineAnimation();
    }, { once: true });
  }
  requestAnimationFrame(() => {
    dropHeading.classList.add("letters-ready");
    if (previewReducedMotion.matches || !letters.length) maybeStartDragDemo();
  });
} else {
  headlineAnimationComplete = true;
}

const scrollHeading = document.querySelector(".how-hero h1");
const bauhausWord = scrollHeading?.querySelector(".bauhaus-word");
if (bauhausWord) {
  let previousColor;
  const letters = Array.from(bauhausWord.textContent, (character) => {
    const color = randomBauhausColor(previousColor);
    previousColor = color;
    const letter = document.createElement("span");
    letter.style.color = color;
    letter.textContent = character;
    return letter;
  });
  bauhausWord.replaceChildren(...letters);
}
if (scrollHeading && !previewReducedMotion.matches) {
  prepareDropHeading(scrollHeading);
  if ("IntersectionObserver" in window) {
    scrollHeading.classList.add("scroll-heading-pending");
    const headingObserver = new IntersectionObserver((entries) => {
      for (const entry of entries) {
        scrollHeading.classList.toggle("letters-ready", entry.isIntersecting);
      }
    }, { threshold: 0.15, rootMargin: "0px 0px -10% 0px" });
    headingObserver.observe(scrollHeading);
  } else {
    requestAnimationFrame(() => scrollHeading.classList.add("letters-ready"));
  }
}

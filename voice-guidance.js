/* Recorded English interface guidance. One player; no remote dependencies.
 * This module observes the existing storefront's actual controls and statuses.
 * It never starts, cancels, changes, or duplicates a download. */
(() => {
  "use strict";
  const button = document.getElementById("voice-guidance-toggle");
  if (!button) return;
  const assets = Object.freeze([
    "welcome",
    "download",
    "android",
    "windows",
    "complete",
    "paused",
    "resume",
    "cancel",
    "error",
    "apps",
    "games",
    "creative",
    "utilities",
    "all",
    "search",
    "no_results",
    "gallery",
    "about",
    "music_on",
    "music_off",
    "voice_on",
    "voice_off",
    "download_android",
    "download_windows",
  ]);
  const valid = new Set(assets);
  const storageKey = "econogreen-voice-guidance";
  const player = new Audio();
  player.id = "voice-guidance-audio";
  player.hidden = true;
  player.setAttribute("aria-hidden", "true");
  document.body.append(player);
  player.preload = "none";
  player.volume = 0.95;
  const music = document.getElementById("background-music");
  let enabled = true,
    generation = 0,
    current = null,
    originalVolume = null,
    hasGesture = false,
    pending = null;
  try {
    enabled = localStorage.getItem(storageKey) !== "off";
  } catch (_) {}
  const busy = () =>
    Boolean(document.querySelector('a[data-apk][aria-busy="true"]'));
  function preference(on) {
    enabled = on;
    try {
      localStorage.setItem(storageKey, on ? "on" : "off");
    } catch (_) {}
    updateToggle();
  }
  function updateToggle() {
    button.setAttribute("aria-pressed", String(enabled));
    button.setAttribute(
      "aria-label",
      enabled ? "Disable voice guidance" : "Enable voice guidance",
    );
    button.title = enabled ? "Voice guidance on" : "Voice guidance off";
    button.querySelector("span").textContent = enabled ? "Voice" : "Voice off";
  }
  function duck() {
    if (!music || originalVolume !== null) return;
    originalVolume = music.volume;
    music.volume = Math.min(originalVolume, 0.18);
  }
  function restore() {
    if (music && originalVolume !== null) {
      music.volume = originalVolume;
      originalVolume = null;
    }
  }
  function stop() {
    generation++;
    current = null;
    pending = null;
    try {
      player.pause();
    } catch (_) {}
    restore();
  }
  function play(name, force = false, afterCurrent = false) {
    if (
      !valid.has(name) ||
      (!enabled && !force) ||
      !hasGesture ||
      document.hidden
    )
      return;
    if (current === name && !player.paused) return;
    if (afterCurrent && current && !player.paused) {
      pending = name;
      return;
    }
    pending = null;
    const token = ++generation;
    try {
      player.pause();
      current = name;
      player.src = `media/voice/${name}.mp3`;
      duck();
      Promise.resolve(player.play()).catch(() => {
        if (token === generation) {
          current = null;
          restore();
        }
      });
    } catch (_) {
      if (token === generation) {
        current = null;
        restore();
      }
    }
  }
  player.addEventListener("ended", () => {
    const next = pending;
    pending = null;
    current = null;
    restore();
    if (next && enabled) play(next);
  });
  player.addEventListener("error", () => {
    current = null;
    pending = null;
    restore();
  });
  button.addEventListener("click", (e) => {
    if (!e.isTrusted) return;
    hasGesture = true;
    if (enabled) {
      stop();
      preference(false);
      play("voice_off", true);
    } else {
      preference(true);
      play("voice_on", true);
    }
  });
  const filterNames = {
    all: "all",
    game: "games",
    creative: "creative",
    utility: "utilities",
  };
  document.addEventListener(
    "click",
    (e) => {
      if (!e.isTrusted || !(e.target instanceof Element)) return;
      const firstGesture = !hasGesture;
      hasGesture = true;
      if (e.target.closest("#voice-guidance-toggle")) return;
      const control = e.target.closest('a,button,summary,input[type="search"]');
      if (!control) {
        if (firstGesture) play("welcome");
        return;
      }
      if (control.matches("a[data-apk]")) {
        if (!busy() || control.getAttribute("aria-busy") === "true")
          play(
            control.dataset.mime === "application/zip"
              ? "download_windows"
              : control.dataset.name?.startsWith("AmiriOffroad")
                ? "download_android"
                : "download",
          );
        return;
      }
      if (control.id === "search") {
        play("search");
        return;
      }
      if (control.matches("button.cancel-download:not(.clear-download)")) {
        const text = control.textContent.trim().toLowerCase();
        if (text === "resume" && !busy()) play("resume");
        return;
      }
      if (control.matches('a.native[href*="/download/"]')) {
        play(control.href.includes("offroad-windows") ? "windows" : "android");
        return;
      }
      if (control.matches("button[data-filter]")) {
        play(filterNames[control.dataset.filter]);
        return;
      }
      if (control.matches("button[data-gallery]")) {
        play("gallery");
        return;
      }
      if (control.id === "background-music-toggle") return;
      if (control.matches('a[href="#about"]')) {
        play("about");
        return;
      }
      if (control.matches('a[href="#downloads"]')) {
        play("apps");
        return;
      }
      if (control.matches('a.brand[href="#top"], .eg-intro-skip')) {
        play("welcome");
        return;
      }
    },
    true,
  );
  // Our target listener runs after the existing app's music preference handler.
  document
    .getElementById("background-music-toggle")
    ?.addEventListener("click", (e) => {
      if (e.isTrusted) {
        hasGesture = true;
        play(
          e.currentTarget.getAttribute("aria-pressed") === "true"
            ? "music_on"
            : "music_off",
        );
      }
    });
  button.setAttribute("data-voice-ready", "true");
  const search = document.getElementById("search"),
    noResults = document.getElementById("no-results");
  if (search) {
    let timer = 0,
      lastEmpty = false;
    search.addEventListener("focus", () => {
      if (hasGesture) play("search");
    });
    search.addEventListener("input", () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const empty = !!noResults && !noResults.hidden;
        if (empty && !lastEmpty) play("no_results");
        lastEmpty = empty;
      }, 350);
    });
  }
  // Status announcements are based on observed provider workflow state.
  const statuses = new WeakMap();
  const observer = new MutationObserver((records) => {
    const changed = new Set();
    for (const record of records) {
      const node =
        record.target.nodeType === 1
          ? record.target
          : record.target.parentElement;
      const status = node?.closest(".download-status");
      if (status) changed.add(status);
    }
    for (const el of changed) {
      const text = el.textContent.trim();
      let next = "";
      if (/^100%\s*·|^Saved to your device/i.test(text)) next = "complete";
      else if (/^Paused\s*·/i.test(text)) next = "paused";
      else if (/^Download cancelled\./i.test(text)) next = "cancel";
      else if (
        /^(File unavailable|Release changed|Release range could not|Unexpected range|Browser storage could not|Saved data could not|Saved download could not|Unable to save|Could not save|Incomplete file)/i.test(
          text,
        )
      )
        next = "error";
      const previous = statuses.get(el) || "";
      statuses.set(el, next);
      if (next && next !== previous) play(next, false, next === "complete");
    }
  });
  document.querySelectorAll(".download-status").forEach((el) => {
    statuses.set(el, "");
    observer.observe(el, {
      childList: true,
      subtree: true,
      characterData: true,
    });
  });
  document.addEventListener("visibilitychange", () => {
    if (document.hidden) stop();
  });
  window.addEventListener("pagehide", stop);
  updateToggle();
})();

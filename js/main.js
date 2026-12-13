/* =============================================================================
 *  main.js — light progressive enhancement only.
 *
 *  The page content (publications) is STATIC HTML, pre-rendered from
 *  js/data.js by build.js — so search engines see it without running JS.
 *  This file adds list navigation, media previews and GitHub star counts.
 *
 *  To change content: edit js/data.js, then run `node build.js`.
 * ========================================================================== */

(function () {
  "use strict";

  const $ = (sel) => document.querySelector(sel);

  function initPublicationLists() {
    const nav = $(".research nav");
    const links = Array.from(nav.querySelectorAll("a"));
    const sections = links.map(link => $(link.hash));
    sections.forEach(section => { section.querySelector(".section__title").hidden = true; });

    function select(hash) {
      const current = links.find(link => link.hash === hash) || links[0];
      links.forEach((link, i) => {
        const active = link === current;
        if (active) link.setAttribute("aria-current", "true");
        else link.removeAttribute("aria-current");
        sections[i].hidden = !active;
        if (!active) sections[i].querySelectorAll("video").forEach(v => v.pause());
      });
    }
    nav.hidden = false;
    select(location.hash);
    links.forEach(link => link.addEventListener("click", event => {
      if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      if (link.hasAttribute("aria-current")) return;
      history.pushState(null, "", link.hash);
      select(link.hash);
    }));
    window.addEventListener("hashchange", () => {
      if (!location.hash || links.some(link => link.hash === location.hash)) select(location.hash);
    });
  }

  function initMediaPreviews() {
    const hover = matchMedia("(hover: hover)");
    const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
    document.querySelectorAll(".pub__thumb--video, .pub__thumb--compare").forEach(thumb => {
      const v = thumb.querySelector("video");
      const title = thumb.closest(".pub").querySelector(".pub__title").textContent;
      const toggle = document.createElement("button");
      toggle.type = "button";
      toggle.className = "preview-toggle";
      toggle.setAttribute("aria-label", (v ? "Video preview of " : "Show result for ") + title);
      toggle.setAttribute("aria-pressed", "false");
      thumb.appendChild(toggle);

      function show(active) {
        toggle.setAttribute("aria-pressed", String(active));
      }
      function preview(active) {
        if (!v) return show(active);
        if (active) v.play().catch(() => {});
        else v.pause();
      }
      if (v) {
        v.muted = true;
        v.addEventListener("play", () => {
          document.querySelectorAll("video").forEach(other => {
            if (other !== v && !other.paused) other.pause();
          });
          show(true);
        });
        v.addEventListener("pause", () => show(false));
      }
      toggle.addEventListener("click", () => preview(v ? v.paused : toggle.getAttribute("aria-pressed") !== "true"));
      // Touch browsers can also fire mouse events when a thumbnail scrolls into view.
      const canHover = event => hover.matches && event.pointerType === "mouse" && !reducedMotion.matches;
      thumb.addEventListener("pointerenter", event => {
        if (canHover(event)) preview(true);
      });
      thumb.addEventListener("pointerleave", event => {
        if (!canHover(event)) return;
        preview(false);
        if (v) v.currentTime = Number(v.dataset.previewStart || 0);
      });
    });
  }

  /* -------------- Live GitHub star counts (data-gh-stars) -------------- */
  function fmtCount(n) {
    return n >= 1000 ? (n / 1000).toFixed(n >= 10000 ? 0 : 1).replace(/\.0$/, "") + "k" : String(n);
  }
  function showStarCount(a, count) {
    const s = a.querySelector(".pub__stars") || document.createElement("span");
    s.className = "pub__stars";
    s.innerHTML = '<span class="pub__star">★</span> ' + fmtCount(count);
    if (!s.parentNode) a.appendChild(s);
  }
  function initGhStars() {
    const cacheTtl = 60 * 60 * 1000;
    const requests = new Map();
    document.querySelectorAll("a[data-gh-stars]").forEach((a) => {
      const repo = a.getAttribute("data-gh-stars");
      const key = "github-stars:" + repo;
      const snapshot = {
        count: Number(a.dataset.ghStarsCount),
        updatedAt: Date.parse(a.dataset.ghStarsUpdated),
      };
      let cached;
      try { cached = JSON.parse(localStorage.getItem(key)); } catch (_) {}
      const valid = (d) => d && Number.isInteger(d.count) && d.count >= 0 && Number.isFinite(d.updatedAt);
      let known = valid(snapshot) ? snapshot : null;
      if (valid(cached) && (!known || cached.updatedAt > known.updatedAt)) known = cached;
      if (known) showStarCount(a, known.count);

      if (!requests.has(repo)) {
        if (known && Date.now() - known.updatedAt < cacheTtl) {
          requests.set(repo, Promise.resolve(known.count));
        } else {
          requests.set(repo, fetch("https://api.github.com/repos/" + repo)
            .then((r) => (r.ok ? r.json() : null))
            .then((d) => {
              if (!d || !Number.isInteger(d.stargazers_count) || d.stargazers_count < 0) return null;
              const record = { count: d.stargazers_count, updatedAt: Date.now() };
              try { localStorage.setItem(key, JSON.stringify(record)); } catch (_) {}
              return record.count;
            })
            .catch(() => null));
        }
      }
      requests.get(repo)
        .then((count) => {
          if (count !== null) showStarCount(a, count);
        });
    });
  }

  /* --------------------------- init ------------------------------------ */
  document.addEventListener("DOMContentLoaded", () => {
    initPublicationLists();
    initMediaPreviews();
    initGhStars();
    const yr = $("#year");
    if (yr && !yr.textContent.trim()) yr.textContent = new Date().getFullYear();
  });
})();

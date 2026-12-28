/*
 * ART STYLE LAYER - behaviour
 * -------------------------------------------------------------------------
 * Adds three non-gameplay things to a game page:
 *   1. sparse decorative bits (aria-hidden, removed for reduced motion);
 *   2. a Hints button + panel with the goal, controls and gentle tips;
 *   3. a "?" keyboard shortcut and Escape-to-close.
 *
 * It reads #art-hints (JSON written at build time by apply-art-styles.mjs)
 * and never touches the game's own state, controls or save data.
 */
(function () {
  "use strict";

  const root = document.documentElement;
  const styleId = root.getAttribute("data-art-style") || "";

  // ---------- hint content ----------
  let hints = {};
  const data = document.getElementById("art-hints");
  if (data) {
    try { hints = JSON.parse(data.textContent) || {}; } catch (error) { hints = {}; }
  }

  // ---------- decorations ----------
  // Fixed, hand-placed spots keep the page calm and the output deterministic.
  const SPOTS = [
    [6, 16, 12], [86, 12, 10], [20, 74, 9], [72, 62, 13],
    [44, 8, 8], [92, 80, 10], [12, 88, 11], [58, 30, 8],
  ];
  function decorate() {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (document.querySelector(".art-scene")) return;
    const scene = document.createElement("div");
    scene.className = "art-scene";
    scene.setAttribute("aria-hidden", "true");
    SPOTS.forEach(([x, y, size], i) => {
      const bit = document.createElement("span");
      bit.className = "art-bit";
      bit.style.setProperty("--x", x + "%");
      bit.style.setProperty("--y", y + "%");
      bit.style.setProperty("--size", size + "px");
      bit.style.setProperty("--i", String(i));
      bit.style.setProperty("--speed", (9 + (i % 5) * 1.6) + "s");
      scene.appendChild(bit);
    });
    document.body.appendChild(scene);
  }

  // ---------- hints panel ----------
  const toggle = document.createElement("button");
  toggle.type = "button";
  toggle.className = "art-hint-toggle";
  toggle.setAttribute("aria-expanded", "false");
  toggle.setAttribute("aria-controls", "art-hint-panel");
  toggle.innerHTML = '<span class="art-hint-badge" aria-hidden="true">?</span> Hints';

  const panel = document.createElement("div");
  panel.className = "art-hint-panel";
  panel.id = "art-hint-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Hints and help");
  panel.hidden = true;

  const styleName = hints.style || styleId;
  const items = [];
  if (hints.goal) items.push(["Goal", hints.goal]);
  if (hints.controls) items.push(["Controls", hints.controls]);
  for (const tip of hints.tips || []) items.push(["Tip", tip]);

  panel.innerHTML =
    '<div class="art-hint-head"><strong>Little help?</strong>' +
    '<button class="art-hint-close" type="button" aria-label="Close hints">&times;</button></div>' +
    (styleName ? '<p class="art-hint-style">' + escapeText(styleName) + "</p>" : "") +
    '<ul class="art-hint-list">' +
    items.map(([label, text]) => "<li><strong>" + escapeText(label) + ":</strong> " + escapeText(text) + "</li>").join("") +
    "</ul>" +
    '<p class="art-hint-foot">Reopen this any time with the Hints button or the ? key. The game&rsquo;s own Help has the full rules.</p>';

  function escapeText(value) {
    return String(value == null ? "" : value)
      .replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function setOpen(open) {
    panel.hidden = !open;
    toggle.setAttribute("aria-expanded", String(open));
    if (open) {
      const close = panel.querySelector(".art-hint-close");
      if (close) close.focus();
    } else {
      toggle.focus({ preventScroll: true });
    }
  }

  toggle.addEventListener("click", () => setOpen(panel.hidden));
  panel.querySelector(".art-hint-close").addEventListener("click", () => setOpen(false));

  document.addEventListener("keydown", (event) => {
    const target = event.target;
    const typing = target && /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName);
    if (typing) return;
    if (event.key === "Escape" && !panel.hidden) { setOpen(false); return; }
    if (event.key === "?" && !event.ctrlKey && !event.metaKey && !event.altKey) {
      event.preventDefault();
      setOpen(panel.hidden);
    }
  });

  document.addEventListener("pointerdown", (event) => {
    if (panel.hidden) return;
    if (panel.contains(event.target) || toggle.contains(event.target)) return;
    setOpen(false);
  });

  function mount() {
    decorate();
    document.body.appendChild(toggle);
    document.body.appendChild(panel);
    // Nudge the eye once, then settle: three short pulses on first load.
    toggle.style.animation = "art-nudge 1.8s ease 3";
    toggle.addEventListener("animationend", () => { toggle.style.animation = ""; }, { once: true });
  }

  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", mount);
  else mount();
})();

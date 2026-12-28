/*
 * Small shared behavior for the static Unni sites:
 * - theme (day/night/auto) remembered in localStorage
 * - drifting petals (decorative, reduced-motion aware)
 * Theme/petals are dependency-free; the Ko-fi support widget loads from ko-fi.com.
 */
(function () {
  'use strict';
  var THEME_KEY = 'unni:theme';
  var root = document.documentElement;

  function systemPrefersDark() {
    try { return window.matchMedia('(prefers-color-scheme: dark)').matches; } catch (e) { return false; }
  }
  function autoTheme(now) {
    now = now || new Date();
    var hour = now.getHours();
    var theme = 'night';
    if (hour >= 6 && hour < 18) theme = 'day';
    else if (hour >= 18 && hour < 21) theme = 'dusk';
    if (theme === 'day' && systemPrefersDark()) theme = 'night';
    return theme;
  }
  function savedTheme() {
    try {
      var v = localStorage.getItem(THEME_KEY);
      return (v === 'day' || v === 'dusk' || v === 'night' || v === 'auto') ? v : null;
    } catch (e) { return null; }
  }
  function applyTheme(mode, persist) {
    var resolved = (!mode || mode === 'auto') ? autoTheme() : mode;
    root.dataset.theme = resolved;
    var meta = document.querySelector('meta[name="theme-color"]:not([media])');
    if (meta) meta.setAttribute('content', resolved === 'night' ? '#261812' : resolved === 'dusk' ? '#F3E3CC' : '#F8ECDA');
    var buttons = document.querySelectorAll('[data-theme-set]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].setAttribute('aria-pressed', String(buttons[i].getAttribute('data-theme-set') === (mode || 'auto')));
    }
    if (persist) {
      try {
        if (mode === 'auto') localStorage.removeItem(THEME_KEY);
        else localStorage.setItem(THEME_KEY, mode);
      } catch (e) { /* ignore */ }
    }
  }
  function initTheme() {
    applyTheme(savedTheme() || 'auto');
    var buttons = document.querySelectorAll('[data-theme-set]');
    for (var i = 0; i < buttons.length; i++) {
      buttons[i].addEventListener('click', function (e) {
        applyTheme(e.currentTarget.getAttribute('data-theme-set'), true);
      });
    }
    document.addEventListener('visibilitychange', function () {
      if (!savedTheme() && !document.hidden) applyTheme('auto');
    });
    try {
      window.matchMedia('(prefers-color-scheme: dark)').addEventListener('change', function () {
        if (!savedTheme()) applyTheme('auto');
      });
    } catch (e) {}
  }

  function initPetals() {
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    if (document.querySelector('.petal-field')) return;
    var field = document.createElement('div');
    field.className = 'petal-field';
    field.setAttribute('aria-hidden', 'true');
    var colors = ['#C46846', '#D6A032', '#34804E', '#E8BEA0'];
    for (var i = 0; i < 4; i++) {
      var p = document.createElement('span');
      p.className = 'petal';
      p.style.left = (9 + i * 22) + '%';
      p.style.background = colors[i % colors.length];
      p.style.animationDelay = (-2 - i * 3) + 's';
      p.style.animationDuration = (12 + i * 2) + 's';
      field.appendChild(p);
    }
    document.body.appendChild(field);
  }


  function initKofiWidget() {
    if (window.__unniKofiWidget) return;
    window.__unniKofiWidget = true;
    try {
      var s = document.createElement('script');
      s.src = 'https://storage.ko-fi.com/cdn/scripts/overlay-widget.js';
      s.async = true;
      s.onload = function () {
        try {
          if (window.kofiWidgetOverlay && window.kofiWidgetOverlay.draw) {
            window.kofiWidgetOverlay.draw('Cybeia', {
              'type': 'floating-chat',
              'floating-chat.donateButton.text': 'Support Us',
              'floating-chat.donateButton.background-color': '#ff38b8',
              'floating-chat.donateButton.text-color': '#fff'
            });
          }
        } catch (e) { /* widget is decorative; static Ko-fi links remain */ }
      };
      document.body.appendChild(s);
    } catch (e) { /* ignore */ }
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', function () { initTheme(); initPetals(); initKofiWidget(); });
  else { initTheme(); initPetals(); initKofiWidget(); }
})();

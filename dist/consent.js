/*
 * Ad and analytics consent. Essential sign-in cookies are not optional and
 * are not managed here. The choice is stored per origin in localStorage and
 * fed to Google Consent Mode; nothing loads conditionally on it.
 */
(function () {
  "use strict";

  var KEY = "cybeia:consent";

  function saved() {
    try {
      var value = localStorage.getItem(KEY);
      return value === "all" || value === "essential" ? value : null;
    } catch (e) {
      return null;
    }
  }

  function apply(choice) {
    var granted = choice === "all";
    var update = {
      ad_storage: granted ? "granted" : "denied",
      ad_user_data: granted ? "granted" : "denied",
      ad_personalization: granted ? "granted" : "denied",
      analytics_storage: granted ? "granted" : "denied"
    };
    try {
      if (typeof window.gtag === "function") window.gtag("consent", "update", update);
      else (window.dataLayer = window.dataLayer || []).push(["consent", "update", update]);
    } catch (e) { /* the choice is still remembered */ }
    try { localStorage.setItem(KEY, choice); } catch (e) { /* private mode */ }
    var banner = document.getElementById("cybeia-consent");
    if (banner) banner.remove();
  }

  function build() {
    if (document.getElementById("cybeia-consent") || !document.body) return;
    var banner = document.createElement("aside");
    banner.id = "cybeia-consent";
    banner.className = "consent";
    banner.setAttribute("role", "region");
    banner.setAttribute("aria-label", "Cookie choices");

    var inner = document.createElement("div");
    inner.className = "consent-inner";

    var text = document.createElement("p");
    text.className = "consent-text";
    text.append(document.createTextNode("We use essential cookies for sign-in. On public pages we also use cookies for ads and analytics. You can accept those or keep them off; the site still works. "));
    var privacy = document.createElement("a");
    privacy.href = "https://cybeia.com/privacy/";
    privacy.textContent = "Privacy";
    text.append(privacy);

    var actions = document.createElement("div");
    actions.className = "consent-actions";

    var accept = document.createElement("button");
    accept.type = "button";
    accept.className = "button button-small";
    accept.textContent = "Accept ads & analytics";
    accept.addEventListener("click", function () { apply("all"); });

    var essential = document.createElement("button");
    essential.type = "button";
    essential.className = "button button-small button-ghost";
    essential.textContent = "Essential only";
    essential.addEventListener("click", function () { apply("essential"); });

    actions.append(accept, essential);
    inner.append(text, actions);
    banner.append(inner);
    document.body.append(banner);
  }

  window.CYBEIA_CONSENT = { open: build, choice: saved };

  if (!saved()) {
    if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", build);
    else build();
  }
})();

"use strict";

// Each site builds independently: node sites/heartboundrealms/build.js
//
// The landing page is a normal shared-layout page. The playable game and the
// archived builds are copied after the build because they are complete HTML
// documents of their own and must not be wrapped in the site shell.

const fs = require("node:fs");
const path = require("node:path");
const { buildSite } = require("../../shared/build.js");

const gamesGame = path.join(__dirname, "..", "games", "src", "games", "game-73-heartbound-realms");
const changelog = fs.readFileSync(path.join(gamesGame, "CHANGELOG.md"), "utf8");

function esc(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

// One <details> per release, newest open. The changelog stays the single
// source of truth: this page does not keep its own copy of the history.
function renderChanges(markdown) {
  const releases = [];
  let current = null;
  for (const raw of markdown.split(/\r?\n/)) {
    const line = raw.trim();
    const heading = line.match(/^##\s+(v[\d.]+)(?:\s*[-–]\s*(.*))?$/);
    if (heading) {
      current = { version: heading[1], name: heading[2] || "", bullets: [] };
      releases.push(current);
      continue;
    }
    if (!current) continue;
    if (line.startsWith("- ")) current.bullets.push(line.slice(2));
    else if (line && !line.startsWith("#")) current.bullets.push(line);
  }
  return releases
    .map(
      (release, index) => `<details class="release"${index === 0 ? " open" : ""}>
  <summary><span class="release-version">${esc(release.version)}</span>${release.name ? `<span class="release-name">${esc(release.name)}</span>` : ""}<span class="release-count">${release.bullets.length} note${release.bullets.length === 1 ? "" : "s"}</span></summary>
  <ul>${release.bullets.map((b) => `<li>${esc(b)}</li>`).join("")}</ul>
</details>`
    )
    .join("\n");
}

const template = fs
  .readFileSync(path.join(__dirname, "src", "index.html"), "utf8")
  .replace("{{CHANGES}}", renderChanges(changelog));

const result = buildSite(__dirname, { content: template });

// Complete documents copied verbatim: the current game, the previous v2.4
// release, and the Forge rebuild this replaces.
const copies = [
  [path.join(gamesGame, "play", "index.html"), "play/index.html"],
  [path.join(__dirname, "archive", "v2-4-18", "index.html"), "archive/v2-4-18/index.html"],
  [
    // Kept two folders deep under archive/ so its ../../../art-styles/
    // references still resolve to the art-style layer copied below.
    path.join(gamesGame, "archive", "pre-v2.4.19-2026-12-20", "play", "index.html"),
    "archive/forge-2026-12-19/play/index.html"
  ]
];
for (const [from, to] of copies) {
  if (!fs.existsSync(from)) throw new Error(`missing ${from}`);
  const target = path.join(result.dist, to);
  fs.mkdirSync(path.dirname(target), { recursive: true });
  fs.copyFileSync(from, target);
}

// The archived Forge build links the shared art-style CSS/JS by relative path.
const artStyles = path.join(__dirname, "..", "games", "src", "art-styles");
const artTarget = path.join(result.dist, "art-styles");
fs.mkdirSync(artTarget, { recursive: true });
for (const name of fs.readdirSync(artStyles).filter((n) => /\.(css|js)$/.test(n))) {
  fs.copyFileSync(path.join(artStyles, name), path.join(artTarget, name));
}
// art-base.css asks for ../assets/fonts; the shared layout keeps its fonts at
// /fonts, so give the archived build the path it was written against.
const gameFonts = path.join(__dirname, "..", "games", "src", "assets", "fonts");
if (fs.existsSync(gameFonts)) fs.cpSync(gameFonts, path.join(result.dist, "assets", "fonts"), { recursive: true });

console.log(`built ${result.site} -> ${result.dist} (plus ${copies.length} complete game documents and the art-style layer)`);

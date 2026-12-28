# Deploying heartboundrealms.cybeia.com

## Current state (2026-12-20)

| Thing | Value |
| --- | --- |
| Pages project | `unni-heartboundrealms` (`4a1e4c9c-8c4c-4c6b-9d98-dc7333a2b638`) |
| Pages URL | https://unni-heartboundrealms.pages.dev |
| Production deployment | https://c00a9759.unni-heartboundrealms.pages.dev |
| Custom domain | `heartboundrealms.cybeia.com` - **active**, CNAME to `unni-heartboundrealms.pages.dev` (proxied) |
| Deploy method | Direct upload of `sites/heartboundrealms/dist` |

The project is not connected to GitHub yet, so a push does not deploy it
automatically. Connect it to `HensonHenson/Unni-Web` in the Pages project settings
when you want push-to-deploy, using the settings below.

## Pages settings

| Setting | Value |
| --- | --- |
| Repository | `HensonHenson/Unni-Web` |
| Production branch | `main` |
| Root directory | `sites/heartboundrealms` |
| Build command | `node build.js` |
| Output directory | `dist` |
| Node version | 22.23 or newer |

The build reads the current game from
`sites/games/src/games/game-73-heartbound-realms/play/index.html` and the changelog
from the same game folder, so the whole repo must be present at build time.
`dist/` is generated and never edited by hand.

## Automatic deploys

`.github/workflows/deploy-heartboundrealms.yml` deploys this site on a push to
`main` when the site, Game 73 or shared files change (or from a manual
`workflow_dispatch`). It uses the same repo secrets as the games workflow:
`CLOUDFLARE_API_TOKEN` (needs **Pages: Edit** on this account) and
`CLOUDFLARE_ACCOUNT_ID`. The workflow is added but has not run yet; it runs on the
next push.

## Redeploy by hand

Build, then upload the directory:

```powershell
node sites/heartboundrealms/build.js
$env:CLOUDFLARE_API_TOKEN = (Get-Content "$HOME\.config\opencode\cloudflare.token" -Raw).Trim()
npx wrangler pages deploy sites/heartboundrealms/dist --project-name unni-heartboundrealms --branch main
```

`wrangler` is used only for the direct upload because the Pages API requires
blake3 asset hashes; it is not a project dependency.

## Verify

- `https://heartboundrealms.cybeia.com/` shows the page with the nav's
  `Storybook Games` hub link marked current (game subsites are not in the nav).
- `/play/` opens the game.
- `/archive/v2-4-18/` and `/archive/forge-2026-12-19/play/` open the archives.
- The in-page player loads when **Play in this page** is pressed, and full screen
  works from the button.

Note: the `cybeia.com` zone challenges non-browser clients, so `curl` gets a 403
"Just a moment..." page on every subdomain. A normal browser passes it; the
`*.pages.dev` URL is the direct check without the challenge.

## Local preview

```powershell
node sites/heartboundrealms/build.js
npx serve sites/heartboundrealms/dist
```

# URL Redirect — Chrome Extension

Chrome extension that redirects one or more remote URL prefixes to local paths (configurable in the popup).

Default example:

```text
https://example.com/app/v1/*
→ http://127.0.0.1:9080/app/*
```

Use **+ Add mapping** for additional From → To pairs.

Examples:

| Remote | Local |
| --- | --- |
| `https://example.com/app/v1/` | `http://127.0.0.1:9080/app/` |
| `https://example.com/app/v1/main.js` | `http://127.0.0.1:9080/app/main.js` |
| `https://example.com/app/v1/assets/x.css` | `http://127.0.0.1:9080/app/assets/x.css` |

## Pattern mappings

Use wildcards in **From** to cover many similar URLs with one row:

- `*` matches one path segment (no `/`).
- `**` matches anything, including `/`.
- In **To**, `$1`, `$2`, … insert the 1st, 2nd, … wildcard match (up to 8).

| From | To | Matches |
| --- | --- | --- |
| `https://example.com/app/v*` | `http://127.0.0.1:9080/app` | any version |
| `https://example.com/*/v*/` | `http://127.0.0.1:9080/$1/` | `.../app/v1/main.js` → `.../app/main.js` |
| `https://*.example.com/**/static/` | `http://127.0.0.1:9080/$2/` | `$1` = subdomain, `$2` = middle path |

The rest of the path (after the pattern) is appended to To, same as plain mappings. A From with no wildcard behaves as before.

**Precedence:** when several mappings match a URL, a direct (no-wildcard) mapping always beats a wildcard one. Among direct mappings the longest From wins; among wildcard mappings the one with the most literal (non-wildcard) text wins.

## Install

1. Start your local server on `http://127.0.0.1:9080`.
2. Open Chrome → `chrome://extensions`.
3. Enable **Developer mode**.
4. Click **Load unpacked**.
5. Select this folder:
   `chrome-extension/` (inside this repo)
6. Keep the extension **ON** (toolbar badge shows `ON`).

## Configure

Click the extension icon → edit mappings → **Save** → hard-refresh the page.

## Toggle

Click the extension icon → **Turn off** / **Turn on**.

## Notes

- Chromium allows HTTPS pages to load `http://127.0.0.1` (localhost mixed-content exception).
- After changing the extension, click **Reload** on `chrome://extensions`, then hard-refresh the page.
- In DevTools → Network, a working redirect shows the remote URL with status `(redirect)` / `307`, and the final URL as `127.0.0.1:9080`.

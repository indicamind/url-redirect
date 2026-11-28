# URL Redirect

Redirect remote URL prefixes to local servers, with configurable From → To mappings and wildcard support. Useful for testing local builds against pages that load assets from a remote host.

## Layout

| Folder | Status | Description |
| --- | --- | --- |
| [`chrome-extension/`](chrome-extension/) | Available | Chrome (Manifest V3) extension |
| `firefox-extension/` | Planned | Firefox version |

## Quick start (Chrome)

1. Start your local server on `http://127.0.0.1:9080`.
2. Open `chrome://extensions` and enable **Developer mode**.
3. Click **Load unpacked** and select the `chrome-extension/` folder.
4. Click the extension icon, edit the mappings, and **Save**.

See [`chrome-extension/README.md`](chrome-extension/README.md) for mapping patterns, precedence rules, and troubleshooting notes.

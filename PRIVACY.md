# Privacy Policy for URL Redirect

**Last updated:** December 11, 2026

**URL Redirect** ("the extension") is an open-source Chrome extension designed to redirect user-configured remote URLs and URL prefixes to local development server URLs.

## Data Collection

URL Redirect **does not collect, store externally, share, sell, or transmit any personal data, browsing history, or web page content**.

Specifically, the extension:
- Does **not** use analytics, telemetry, or tracking scripts.
- Does **not** make any external network requests of its own.
- Does **not** read or log the contents of web pages or network payloads.

## Local Storage

The extension uses Chrome's `chrome.storage.local` API solely to save your settings on your own device, including:
- Your configured **From → To** URL mappings.
- Whether the extension is currently **Enabled** or **Disabled**.

This data remains strictly in your local browser storage and is never transmitted to any server or third party. You can clear it at any time by removing your mappings in the popup or uninstalling the extension.

## Permissions

The extension requests only the permissions required to perform URL redirection:
- **`declarativeNetRequest` & `declarativeNetRequestWithHostAccess`**: Used to register and update local browser redirect rules based on the mappings you configure. Rules are evaluated natively by Chrome without inspecting page contents.
- **`storage`**: Used to persist your mappings and enabled/disabled state in `chrome.storage.local`.
- **Host permissions (`http://*/*`, `https://*/*`)**: Required so Chrome can apply your configured redirect rules to any remote domain or path you choose to map to your local server.

## Third-Party Services

URL Redirect does not integrate with or send data to any third-party services.

## Changes to This Policy

If this privacy policy is updated, the changes will be posted in this file with an updated date.

## Contact

If you have any questions about this privacy policy, please open an issue in the GitHub repository:
https://github.com/indicamind/url-redirect/issues

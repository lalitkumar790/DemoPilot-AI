# DemoPilot local browser companion

1. Download or clone this repository and open Chrome's `chrome://extensions`.
2. Enable Developer mode; click Load unpacked and select the `extension` folder.
3. Reload https://demopilot-ai.vercel.app, enter a public HTTPS project URL.
4. Click the extension icon and Grant site access & explore. Subsequent scans on that origin can start from the studio.
5. Review the captured text and remove any sensitive snapshot before generating the script.
6. Open a scene, and the companion reuses its project tab and highlights an observed control. Click the actual feature yourself.

The companion uses site permissions granted by the user, opens real rendered pages in a separate local tab, and follows up to four same-origin links. It never clicks buttons or submits forms automatically. It does not take screenshots, read form input values, or upload evidence directly; the studio submits only after user confirmation. Signed-in pages can contain sensitive visible text; use a public demo in a separate browser profile. Browser state is local and transient. Unpacked extension has not been reviewed by Chrome Web Store.
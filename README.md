# College Text Hub Quick Share

Standalone static frontend for GitHub Pages. No build step or package manager is needed.

## Before publishing

1. Deploy the separate `public-share-script` Apps Script backend first. Follow its `README_HINGLISH.txt`.
2. Check that `config.js` contains the Web App `/exec` URL from the **separate public-share project** (not the admin backend). Replace it if needed.
3. In the backend Script Properties, set `PUBLIC_SHARE_ORIGIN` to the Pages **origin only**. For this account it is `https://hetuv21.github.io` (no repository path or trailing slash).
    
The Apps Script Web App must be deployed as **Execute as: Me** and **Who has access: Anyone**. Deploy code changes as a new version.

## Publish on GitHub Pages

1. Create a separate GitHub repository for this public share page.
2. Upload the **contents of this folder** (`index.html`, `style.css`, `app.js`, `config.js`, `.nojekyll`, and this README) to the repository root. Do not upload the parent `public-share-site` folder as a nested folder.
3. In the repository, open **Settings → Pages** and choose **Deploy from a branch**, branch `main`, folder `/(root)`.
4. Open the published Pages URL and create a test share.

If the page says the secure backend did not connect, upload the latest `app.js` from this folder and
publish a new Apps Script version containing the latest `Code.gs` and `Bridge.html`. Confirm the
`PUBLIC_SHARE_ORIGIN` property exactly matches the current page origin.

The client captures the actual nested Apps Script frame that sends `ready` and sends RPC messages
back to that exact frame. Keep this `app.js` version when publishing; an older one can time out after
the bridge-ready message.

Project Pages may use a URL such as `https://hetuv21.github.io/quick-share/`. Keep `PUBLIC_SHARE_ORIGIN` as `https://hetuv21.github.io`; it is the origin, not the repository URL.

## Local development

Serve these files with a local web server (for example, VS Code Live Server). Set `PUBLIC_SHARE_ORIGIN` in Apps Script to the exact local origin, including port, such as `http://localhost:5500`, and deploy the backend code version that allows localhost. `localhost` and `127.0.0.1` are different origins. Restore the Pages origin after local testing.

The frontend uses relative asset paths and works from a GitHub Pages repository subpath. The QR code library is loaded from a CDN when needed; the copy-link button remains available if the CDN cannot load.

## Privacy and limits

- This page shares text only. The 8-digit code finds the share and stays usable until the selected expiry; the generic site link is optional.
- Optional QR only opens the generic Receive page. It contains no share ID, OTP, or shared text.
- Choose a 5, 10, or 15 minute expiry. The text can be viewed repeatedly until then and is limited to 10,000 characters.
- The Apps Script owner can access the backing Google Sheet. Do not use this beta to share passwords or highly sensitive material.
- Apps Script and Sheets quotas apply. There is no unlimited traffic guarantee.

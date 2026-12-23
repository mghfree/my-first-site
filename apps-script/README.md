# Google Apps Script signup backend

This backend stores each registration in a Google Sheet and optional uploads in a Drive folder owned by the account that deploys the script. The form collects name and email; uploads are optional PDF, JPG, or PNG files up to 5 MB. It does not send email updates.

## Deploy it

1. Create a project at [script.google.com](https://script.google.com/).
2. Copy `Code.gs` into the Apps Script editor. Add an HTML file named `Index` and copy `Index.html` into it.
3. In the editor, run `setupStorage` once and authorize Google Sheets and Drive access. This creates the registration spreadsheet and upload folder in your Drive; their IDs are kept in script properties. The sheet and folder are private by default.
4. Choose **Deploy → New deployment → Web app**. Set **Execute as** to your account and **Who has access** to **Anyone** so visitors can submit without signing in. Anyone with the deployed form URL can submit; the saved sheet and files remain in your Drive and are not made public by the script.
5. Copy the web app URL ending in `/exec`. In the repository's `index.html`, set `REGISTRATION_APP_URL` near the bottom to that URL, then commit the change. The Join the list button stays disabled until a valid URL is configured.
6. To publish backend code changes, edit the deployment and select a new version.

## Before sharing publicly

This is a small demo endpoint, not a hardened production signup service. It validates fields, file extensions and file signatures, caps files at 5 MB, and includes a basic honeypot. Because the form is public, add CAPTCHA or equivalent abuse controls and monitor your Apps Script quotas before promoting it widely. Publish a privacy/retention policy appropriate to your use, and don't collect sensitive information. Review and delete registrations or files when they are no longer needed.

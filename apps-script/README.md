# Google Apps Script signup backend and gallery

The backend stores registration details in a Google Sheet and optional uploads in a Drive folder owned by the account that deploys the script. Name and email are private. Files are private by default. A JPG/PNG appears in the public gallery only after the uploader separately opts in and the site owner approves it in the Sheet. Gallery images are limited to 1 MB; other uploads may be PDF, JPG, or PNG up to 5 MB. The demo does not send email updates.

## Deploy it

1. Create a project at [script.google.com](https://script.google.com/).
2. Copy `Code.gs` into the Apps Script editor. Add HTML files named `Index` and `Gallery`, then copy `Index.html` and `Gallery.html` into them.
3. Run `setupStorage` once and authorize Google Sheets and Drive access. It creates the registration spreadsheet and upload folder in your Drive; their IDs are kept in script properties. If storage was already initialized, run `setupStorage` again to add the gallery columns to the sheet.
4. Choose **Deploy → New deployment → Web app**. Set **Execute as** to your account and **Who has access** to **Anyone** so visitors can register and view approved images without signing in. Anyone with the web app URL can submit; the saved sheet and Drive files are not made public by the script.
5. Copy the web app URL ending in `/exec`. In the repository's `index.html`, set `REGISTRATION_APP_URL` near the bottom to that URL, then commit the change. The signup and gallery links stay disabled until a valid URL is configured.
6. To publish backend changes, edit the deployment and select a new version.

## Review gallery submissions

The `Registrations` sheet has `Gallery consent`, `Gallery status`, and `Drive file ID` columns. For an image marked `Pending`, review the file in the private Drive folder. Change its status to exactly `Approved` to include it in the public gallery, or leave/change it to `Private` to keep it hidden. The public gallery function checks both the consent and approval columns, serves only JPG/PNG data, shows no names or emails, and returns at most the latest eight approved images. It does not change Drive sharing permissions. To remove an image, change its status from `Approved` to `Private`.

## Before sharing publicly

This is a small demo endpoint, not a hardened production signup service. It validates fields, file extensions and signatures, caps file size, and includes a basic honeypot. Anyone can view approved gallery images and anyone with the signup URL can submit. Add CAPTCHA or equivalent abuse controls and monitor Apps Script quotas before promoting it widely. Publish a privacy/retention policy appropriate to your use, and don't collect sensitive information. Review and delete registrations or files when they are no longer needed.

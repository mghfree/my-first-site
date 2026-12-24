# Google Apps Script backend

The Apps Script backend stores contact messages in the private `Contact messages` tab of a Google Sheet and emails each message to the configured site-owner address. The sender's name, email, message, and submission time are stored. The contact form is a static page, so it does not require visitors to sign in.

The project also includes the original optional signup and community-gallery backend. Signup uploads remain private by default; gallery images appear only after the uploader opts in and the site owner approves them.

## Deploy the contact form

1. Create a project at [script.google.com](https://script.google.com/).
2. Copy `Code.gs` into the Apps Script editor. Add HTML files named `Index` and `Gallery`, and copy `Index.html` and `Gallery.html` into them.
3. Run `setupStorage` once and authorize access. It creates the private spreadsheet and upload folder in your Google Drive. The spreadsheet ID and folder ID are kept in script properties.
4. In **Project Settings → Script properties**, add `CONTACT_NOTIFICATION_EMAIL` with the inbox address that should receive messages.
5. Run `authorizeContactEmail` once and grant email-sending permission.
6. Choose **Deploy → New deployment → Web app**. Set **Execute as** to your account and **Who has access** to **Anyone**. The script runs as the owner, so visitors can submit without access to your Sheet or Drive.
7. Copy the web app URL ending in `/exec`. In the repository's `index.html`, replace `PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE` in `CONTACT_APP_URL` with that URL, then publish the site.
8. To publish backend changes later, edit the deployment and select a new version.

Each valid submission is saved to the `Contact messages` tab and emailed to `CONTACT_NOTIFICATION_EMAIL`. The sender's address is set as the reply-to address. If notification delivery fails, the message remains saved and the response tells the visitor that email delivery failed.

## Signup and gallery storage

The `Registrations` tab stores signups. Optional uploads are saved in a private Drive folder. To show an image in the public gallery, review the file and change its `Gallery status` to exactly `Approved`; only opted-in, approved JPG/PNG images are returned. Names and email addresses are never displayed in the gallery.

## Before sharing publicly

This is a small demo endpoint, not a hardened production contact service. Anyone with the form can submit messages, and Apps Script has daily email quotas. Add abuse controls and monitor quotas before promoting it widely. Publish a privacy and retention policy, don't request sensitive information, and review/delete stored messages when they are no longer needed.

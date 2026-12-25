# Connect the contact form

The contact form sends submissions through a Google Apps Script web app. The
script emails each message to the inbox you choose, and uses the submitter's
address as the reply-to address.

1. Create a project at [script.google.com](https://script.google.com/) and copy
   the contents of [`Code.gs`](Code.gs) into its `Code.gs` file.
   Also copy [`appsscript.json`](appsscript.json) to the project's manifest
   (under **Project Settings → Show "appsscript.json" manifest file**).
2. In **Project Settings → Script properties**, add a property named
   `CONTACT_EMAIL` and set its value to the inbox that should receive messages.
   Keep the address in Script Properties rather than committing it to this
   public repository.
3. Select **Deploy → New deployment → Web app**. Set **Execute as** to your
   account and **Who has access** to **Anyone**, then deploy and authorize the
   requested mail permission.
4. Copy the deployed web app URL. In the root `index.html`, replace
   `PASTE_YOUR_APPS_SCRIPT_WEB_APP_URL_HERE` in `CONTACT_APP_URL` with that URL.
   It must be the deployed URL ending in `/exec`.
5. Commit and push the change to `main`. Once GitHub Pages finishes publishing,
   submit a test message and verify it arrives in the configured inbox.

When redeploying changes to the script, create a new version of the existing
deployment. The sheet utilities `emailDataRow` and
`sendMessageToEmailDatabase` are also included in `Code.gs`; they are separate
from contact-form delivery.

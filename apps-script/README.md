# Connect the contact form

The contact form sends submissions through a Google Apps Script web app. The
script saves each message to a private Google spreadsheet, emails it to the
inbox you choose, and uses the submitter's address as the reply-to address.
The spreadsheet is created automatically on the first valid submission. Its
ID is stored in the script's `CONTACT_SPREADSHEET_ID` property, and its link is
included in each notification email.

1. Create a project at [script.google.com](https://script.google.com/) and copy
   the contents of [`Code.gs`](Code.gs) into its `Code.gs` file.
   Also copy [`appsscript.json`](appsscript.json) to the project's manifest
   (under **Project Settings → Show "appsscript.json" manifest file**).
2. In **Project Settings → Script properties**, add a property named
   `CONTACT_EMAIL` and set its value to the inbox that should receive messages.
   Keep the address in Script Properties rather than committing it to this
   public repository. Do not set `CONTACT_SPREADSHEET_ID`; the script creates
   the database spreadsheet automatically.
3. In the Apps Script editor, select `initializeContactDatabase` and click
   **Run**. Review and authorize the mail and Google Sheets permissions. This
   creates a private spreadsheet named **Ghost.ai Contact Messages** in your
   Google Drive; find its link in the execution log. The spreadsheet ID is
   stored automatically in the `CONTACT_SPREADSHEET_ID` script property.
4. Select **Deploy → Manage deployments**, edit the existing web app
   deployment, select **New version**, and deploy. Set **Execute as** to your
   account and **Who has access** to **Anyone**. If the web app URL changes,
   update `CONTACT_APP_URL` in the root `index.html` to the deployed URL ending
   in `/exec`.
5. Commit and push the change to `main`. Once GitHub Pages finishes publishing,
   submit a test message and verify it arrives in the configured inbox and
   appears in the **Messages** sheet of the created spreadsheet.

When redeploying changes to the script, create a new version of the existing
deployment. The sheet utilities `emailDataRow` and
`sendMessageToEmailDatabase` are also included in `Code.gs`; they are separate
from contact-form delivery.

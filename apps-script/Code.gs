function doPost(e) {
  var fields = e && e.parameter ? e.parameter : {};
  var name = String(fields.name || '').trim();
  var email = String(fields.email || '').trim();
  var message = String(fields.message || '').trim();

  if (fields.website) {
    return contactResponse_('Message not sent', 'Please return to the contact form and try again.');
  }
  if (!name || name.length > 120 || !email || email.length > 254 ||
      !message || message.length > 5000) {
    return contactResponse_('Message not sent', 'Please check the form fields and try again.');
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    return contactResponse_('Message not sent', 'Please enter a valid email address.');
  }

  var recipient = PropertiesService.getScriptProperties().getProperty('CONTACT_EMAIL');
  if (!recipient) {
    console.error('Contact form is missing the CONTACT_EMAIL script property.');
    return contactResponse_('Message not sent', 'The contact form is temporarily unavailable. Please try again later.');
  }

  var database;
  try {
    database = saveContactMessage_(name, email, message);
  } catch (error) {
    console.error('Contact form message could not be saved: ' + error);
    return contactResponse_('Message not sent', 'The message could not be saved. Please try again later.');
  }

  try {
    MailApp.sendEmail({
      to: recipient,
      replyTo: email,
      subject: 'New website contact form message',
      body: 'Name: ' + name + '\nEmail: ' + email + '\n\n' + message +
        '\n\nSaved in the contact database: ' + database.url
    });
  } catch (error) {
    console.error('Contact form email could not be sent: ' + error);
    return contactResponse_('Message saved', 'Your message was saved, but the email notification could not be delivered.');
  }

  return contactResponse_('Message sent', 'Thanks for reaching out. Your message has been sent.');
}

function saveContactMessage_(name, email, message) {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var spreadsheet = getOrCreateContactSpreadsheet_();
    var sheet = spreadsheet.getSheetByName('Messages');
    sheet.appendRow([
      new Date(),
      sheetText_(name),
      sheetText_(email),
      sheetText_(message)
    ]);

    return { url: spreadsheet.getUrl() };
  } finally {
    lock.releaseLock();
  }
}

function initializeContactDatabase() {
  var lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    var spreadsheet = getOrCreateContactSpreadsheet_();
    console.log('Contact database: ' + spreadsheet.getUrl());
    console.log('Remaining daily email quota: ' + MailApp.getRemainingDailyQuota());
    return spreadsheet.getUrl();
  } finally {
    lock.releaseLock();
  }
}

function getOrCreateContactSpreadsheet_() {
  var properties = PropertiesService.getScriptProperties();
  var spreadsheetId = properties.getProperty('CONTACT_SPREADSHEET_ID');
  var spreadsheet;

  if (spreadsheetId) {
    spreadsheet = SpreadsheetApp.openById(spreadsheetId);
    if (!spreadsheet.getSheetByName('Messages')) {
      throw new Error('The configured contact spreadsheet is missing its Messages sheet.');
    }
  } else {
    spreadsheet = SpreadsheetApp.create('Ghost.ai Contact Messages');
    var sheet = spreadsheet.getSheets()[0];
    sheet.setName('Messages');
    sheet.appendRow(['Received at', 'Name', 'Email', 'Message']);
    properties.setProperty('CONTACT_SPREADSHEET_ID', spreadsheet.getId());
  }

  return spreadsheet;
}

function sheetText_(value) {
  return /^[=+\-@\t\r]/.test(value) ? "'" + value : value;
}

function contactResponse_(title, message) {
  var html = '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + title + ' - Ghost.ai</title>' +
    '<style>body{margin:0;padding:24px;background:#121315;color:#e7e7e8;' +
    'font:16px/1.5 Arial,sans-serif}.card{max-width:520px;margin:10vh auto;padding:32px;' +
    'background:#1e1f21;border-radius:12px}a{color:#b6b7ff}</style></head>' +
    '<body><main class="card"><h1>' + title + '</h1><p>' + message + '</p>' +
    '<a href="https://mghfree.github.io/my-first-site/">Return to Ghost.ai</a>' +
    '</main></body></html>';
  return HtmlService.createHtmlOutput(html).setTitle(title + ' - Ghost.ai');
}

function emailDataRow(rowNumber) {
  var sheet = SpreadsheetApp.getActiveSheet();
  var data = sheet.getDataRange().getValues();

  if (!Number.isInteger(rowNumber) || rowNumber < 1 || rowNumber > data.length) {
    throw new Error('rowNumber must be a valid row number in the active sheet.');
  }

  var recipient = PropertiesService.getScriptProperties().getProperty('CONTACT_EMAIL');
  if (!recipient) {
    throw new Error('Set the CONTACT_EMAIL script property before sending email.');
  }

  var rowData = data[rowNumber - 1].join(' ');
  MailApp.sendEmail(recipient, 'Data in row ' + rowNumber, rowData);
}

function sendMessageToEmailDatabase(subject, message) {
  if (typeof subject !== 'string' || subject.trim() === '') {
    throw new Error('subject must not be empty.');
  }
  if (typeof message !== 'string' || message.trim() === '') {
    throw new Error('message must not be empty.');
  }

  var values = SpreadsheetApp.getActiveSheet().getDataRange().getValues();
  if (values.length < 2) {
    throw new Error('The active sheet must contain an Email header and at least one contact.');
  }

  var headers = values[0].map(function (header) {
    return String(header).trim().toLowerCase();
  });
  var emailColumn = headers.indexOf('email');
  if (emailColumn === -1) {
    throw new Error('The first row must contain a column headed Email.');
  }

  var recipients = [];
  var seen = {};
  var emailPattern = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
  for (var i = 1; i < values.length; i++) {
    var email = String(values[i][emailColumn] || '').trim();
    if (email === '') continue;
    if (!emailPattern.test(email)) {
      throw new Error('Invalid email address in row ' + (i + 1) + '.');
    }

    var key = email.toLowerCase();
    if (!seen[key]) {
      seen[key] = true;
      recipients.push(email);
    }
  }

  if (recipients.length === 0) {
    throw new Error('No email addresses were found under the Email header.');
  }
  if (recipients.length > MailApp.getRemainingDailyQuota()) {
    throw new Error('Not enough daily email quota to send to all recipients.');
  }

  recipients.forEach(function (recipient) {
    MailApp.sendEmail(recipient, subject, message);
  });
}

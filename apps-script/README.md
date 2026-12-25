```javascript
function emailDataRow(rowNumber) {
  var sheet = SpreadsheetApp.getActiveSheet();
  var data = sheet.getDataRange().getValues();

  if (!Number.isInteger(rowNumber) || rowNumber < 1 || rowNumber > data.length) {
    throw new Error('rowNumber must be a valid row number in the active sheet.');
  }

  var rowData = data[rowNumber - 1].join(" ");
  MailApp.sendEmail(
    'recipient@example.com',
    'Data in row ' + rowNumber,
    rowData
  );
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
  var emailPattern = /^[^\\s@]+@[^\\s@]+\\.[^\\s@]+$/;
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
```

Replace `recipient@example.com` in `emailDataRow` with the intended recipient before running it. For bulk messages, add an `Email` header to the first row of the active sheet, then call `sendMessageToEmailDatabase('Subject', 'Message text')`. The bulk function skips blank cells, removes duplicate addresses, validates all addresses before sending, and sends each recipient an individual message.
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
```

Replace `recipient@example.com` with the intended recipient before running the function.
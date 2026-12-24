const REGISTRATION_SETTINGS = Object.freeze({
  spreadsheetProperty: "REGISTRATION_SPREADSHEET_ID",
  folderProperty: "REGISTRATION_FOLDER_ID",
  spreadsheetName: "Make Believe — Registration List",
  sheetName: "Registrations",
  folderName: "Make Believe Registrations",
  maxFileBytes: 5 * 1024 * 1024,
  maxGalleryImageBytes: 1 * 1024 * 1024,
  maxGalleryImages: 8
});

const REGISTRATION_HEADERS = [
  "Submitted at", "Name", "Email", "Uploaded file", "Drive file URL",
  "Gallery consent", "Gallery status", "Drive file ID"
];

const CONTACT_SETTINGS = Object.freeze({
  messagesSheetName: "Contact messages",
  notificationEmailProperty: "CONTACT_NOTIFICATION_EMAIL"
});

const CONTACT_HEADERS = ["Submitted at", "Name", "Email", "Message"];

function setupStorage() {
  const properties = PropertiesService.getScriptProperties();
  let spreadsheetId = properties.getProperty(REGISTRATION_SETTINGS.spreadsheetProperty);
  let folderId = properties.getProperty(REGISTRATION_SETTINGS.folderProperty);

  if (!spreadsheetId) {
    const spreadsheet = SpreadsheetApp.create(REGISTRATION_SETTINGS.spreadsheetName);
    spreadsheetId = spreadsheet.getId();
    properties.setProperty(REGISTRATION_SETTINGS.spreadsheetProperty, spreadsheetId);
  }

  if (!folderId) {
    const folder = DriveApp.createFolder(REGISTRATION_SETTINGS.folderName);
    folderId = folder.getId();
    properties.setProperty(REGISTRATION_SETTINGS.folderProperty, folderId);
  }

  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  let sheet = spreadsheet.getSheetByName(REGISTRATION_SETTINGS.sheetName);
  if (!sheet) {
    sheet = spreadsheet.insertSheet(REGISTRATION_SETTINGS.sheetName);
  }
  if (sheet.getLastRow() === 0) {
    sheet.appendRow(REGISTRATION_HEADERS);
  } else {
    REGISTRATION_HEADERS.forEach(function (header, index) {
      if (!sheet.getRange(1, index + 1).getValue()) {
        sheet.getRange(1, index + 1).setValue(header);
      }
    });
  }

  let messagesSheet = spreadsheet.getSheetByName(CONTACT_SETTINGS.messagesSheetName);
  if (!messagesSheet) {
    messagesSheet = spreadsheet.insertSheet(CONTACT_SETTINGS.messagesSheetName);
  }
  if (messagesSheet.getLastRow() === 0) {
    messagesSheet.appendRow(CONTACT_HEADERS);
  }

  Logger.log("Registration sheet: " + spreadsheet.getUrl());
  Logger.log("Contact messages are stored in the Contact messages tab.");
  Logger.log("Private upload folder: " + DriveApp.getFolderById(folderId).getUrl());
}

function authorizeContactEmail() {
  Logger.log("Remaining daily email recipients: " + MailApp.getRemainingDailyQuota());
}

function doGet(event) {
  if (event && event.parameter && event.parameter.page === "gallery") {
    return HtmlService.createHtmlOutputFromFile("Gallery")
      .setTitle("Make Believe — Community Gallery")
      .addMetaTag("viewport", "width=device-width, initial-scale=1");
  }
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("Make Believe — Join the list")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
}

function doPost(event) {
  const payload = event && event.parameter ? event.parameter : {};
  if (String(payload.website || "").trim()) {
    return contactResponse_(false, "This message could not be accepted. Please try again.");
  }

  const name = String(payload.name || "").trim();
  const email = String(payload.email || "").trim().toLowerCase();
  const message = String(payload.message || "").trim();
  if (!name || name.length > 120 || /[\r\n]/.test(name) ||
      !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) ||
      email.length > 254 || !message || message.length > 5000) {
    return contactResponse_(false, "Enter a valid name, email address, and message (up to 5,000 characters).");
  }

  const notificationEmail = getRequiredProperty_(CONTACT_SETTINGS.notificationEmailProperty);
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(notificationEmail)) {
    throw new Error("CONTACT_NOTIFICATION_EMAIL must contain a valid email address.");
  }

  const sheet = getContactMessagesSheet_();
  const lock = LockService.getScriptLock();
  let lockAcquired = false;
  try {
    lock.waitLock(10000);
    lockAcquired = true;
    sheet.appendRow([
      new Date(),
      safeSheetText_(name),
      safeSheetText_(email),
      safeSheetText_(message)
    ]);
  } finally {
    if (lockAcquired) {
      lock.releaseLock();
    }
  }

  try {
    MailApp.sendEmail({
      to: notificationEmail,
      replyTo: email,
      name: name,
      subject: "Website message from " + name.replace(/[\r\n]/g, " "),
      body: "From: " + name + "\nEmail: " + email + "\n\n" + message
    });
  } catch (error) {
    console.error("Contact message was saved, but its email notification failed: " + error);
    return contactResponse_(false, "Your message was saved, but the email notification could not be sent. The site owner will need to check the saved message.");
  }

  return contactResponse_(true, "Thanks — your message was sent.");
}

function submitRegistration(payload) {
  if (!payload || typeof payload !== "object") {
    return { ok: false, message: "Please check the form and try again." };
  }
  if (String(payload.website || "").trim()) {
    return { ok: false, message: "This submission could not be accepted." };
  }

  const name = String(payload.name || "").trim();
  const email = String(payload.email || "").trim().toLowerCase();
  const galleryConsent = payload.galleryConsent === true;
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false, message: "Enter a valid name and email address." };
  }
  if (payload.consent !== true) {
    return { ok: false, message: "Please confirm the storage notice to continue." };
  }
  if (galleryConsent && !payload.file) {
    return { ok: false, message: "Choose a JPG or PNG before requesting gallery review." };
  }

  const sheet = getRegistrationSheet_();
  let uploadedFile = null;
  let uploadedName = "";
  let galleryStatus = "Private";

  if (payload.file) {
    const validated = validateUpload_(payload.file, galleryConsent);
    if (validated.error) {
      return { ok: false, message: validated.error };
    }
    uploadedName = validated.originalName;
    uploadedFile = DriveApp.getFolderById(getRequiredProperty_(REGISTRATION_SETTINGS.folderProperty))
      .createFile(validated.blob);
    if (galleryConsent) {
      galleryStatus = "Pending";
    }
  }

  const lock = LockService.getScriptLock();
  let lockAcquired = false;
  try {
    lock.waitLock(10000);
    lockAcquired = true;
    sheet.appendRow([
      new Date(),
      safeSheetText_(name),
      safeSheetText_(email),
      safeSheetText_(uploadedName),
      uploadedFile ? uploadedFile.getUrl() : "",
      galleryConsent,
      galleryStatus,
      uploadedFile ? uploadedFile.getId() : ""
    ]);
  } catch (error) {
    if (uploadedFile) {
      try {
        uploadedFile.setTrashed(true);
      } catch (cleanupError) {
        console.error("Could not remove an unlisted upload: " + cleanupError);
      }
    }
    throw error;
  } finally {
    if (lockAcquired) {
      lock.releaseLock();
    }
  }

  return { ok: true };
}

function listApprovedGallery() {
  const sheet = getRegistrationSheet_();
  const lastRow = sheet.getLastRow();
  if (lastRow < 2) {
    return [];
  }

  const rows = sheet.getRange(2, 1, lastRow - 1, REGISTRATION_HEADERS.length).getValues();
  const images = [];
  for (let index = rows.length - 1; index >= 0 && images.length < REGISTRATION_SETTINGS.maxGalleryImages; index--) {
    const row = rows[index];
    if (row[5] !== true || row[6] !== "Approved" || !row[7]) {
      continue;
    }
    const file = DriveApp.getFileById(String(row[7]));
    const blob = file.getBlob();
    const mimeType = blob.getContentType();
    if (mimeType !== "image/jpeg" && mimeType !== "image/png") {
      continue;
    }
    const bytes = blob.getBytes();
    if (bytes.length > REGISTRATION_SETTINGS.maxGalleryImageBytes) {
      continue;
    }
    images.push({ dataUrl: "data:" + mimeType + ";base64," + Utilities.base64Encode(bytes) });
  }
  return images;
}

function getRegistrationSheet_() {
  const spreadsheetId = getRequiredProperty_(REGISTRATION_SETTINGS.spreadsheetProperty);
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = spreadsheet.getSheetByName(REGISTRATION_SETTINGS.sheetName);
  if (!sheet) {
    throw new Error("Registration sheet is missing. Run setupStorage again.");
  }
  return sheet;
}

function getContactMessagesSheet_() {
  const spreadsheetId = getRequiredProperty_(REGISTRATION_SETTINGS.spreadsheetProperty);
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = spreadsheet.getSheetByName(CONTACT_SETTINGS.messagesSheetName);
  if (!sheet) {
    throw new Error("Contact messages sheet is missing. Run setupStorage again.");
  }
  return sheet;
}

function contactResponse_(success, message) {
  const heading = success ? "Message received" : "Message not sent";
  const color = success ? "#a9c5a2" : "#f0a49a";
  return HtmlService.createHtmlOutput(
    '<!doctype html><html lang="en"><head><meta charset="utf-8">' +
    '<meta name="viewport" content="width=device-width, initial-scale=1">' +
    '<title>' + heading + ' - Ghost.ai</title>' +
    '<style>body{margin:0;padding:32px 18px;background:#121315;color:#e7e7e8;' +
    'font:16px/1.6 Arial,sans-serif}.card{max-width:560px;margin:10vh auto;padding:32px;' +
    'border-radius:16px;background:#1e1f21}h1{margin:0 0 12px;font-size:24px}' +
    'p{margin:0;color:' + color + '}</style></head><body><main class="card"><h1>' +
    heading + '</h1><p>' + message + '</p></main></body></html>'
  ).setTitle(heading + " - Ghost.ai");
}

function getRequiredProperty_(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value) {
    if (key === CONTACT_SETTINGS.notificationEmailProperty) {
      throw new Error("Set CONTACT_NOTIFICATION_EMAIL in the Apps Script project properties.");
    }
    throw new Error("Storage is not initialized. Run setupStorage once in the Apps Script editor.");
  }
  return value;
}

function validateUpload_(file, galleryConsent) {
  if (!file || typeof file.name !== "string" || typeof file.data !== "string") {
    return { error: "The uploaded file could not be read." };
  }
  const extension = file.name.split(".").pop().toLowerCase();
  const types = {
    pdf: { mime: "application/pdf", signature: [37, 80, 68, 70] },
    jpg: { mime: "image/jpeg", signature: [255, 216, 255] },
    jpeg: { mime: "image/jpeg", signature: [255, 216, 255] },
    png: { mime: "image/png", signature: [137, 80, 78, 71, 13, 10, 26, 10] }
  };
  const type = types[extension];
  if (!type) {
    return { error: "Choose a PDF, JPG, or PNG file." };
  }
  if (galleryConsent && type.mime === "application/pdf") {
    return { error: "Gallery review is available for JPG and PNG images only." };
  }
  if (!file.data || file.data.length > Math.ceil(REGISTRATION_SETTINGS.maxFileBytes / 3) * 4 || file.data.length % 4 !== 0 || !/^[A-Za-z0-9+/]+={0,2}$/.test(file.data)) {
    return { error: "The file is empty or exceeds the 5 MB limit." };
  }

  let bytes;
  try {
    bytes = Utilities.base64Decode(file.data);
  } catch (error) {
    return { error: "The selected file could not be decoded." };
  }
  if (bytes.length === 0 || bytes.length > REGISTRATION_SETTINGS.maxFileBytes) {
    return { error: "The file is empty or exceeds the 5 MB limit." };
  }
  if (galleryConsent && bytes.length > REGISTRATION_SETTINGS.maxGalleryImageBytes) {
    return { error: "Images submitted for gallery review must be 1 MB or smaller." };
  }
  if (!hasSignature_(bytes, type.signature)) {
    return { error: "The file contents do not match its PDF, JPG, or PNG extension." };
  }

  let originalName = file.name.replace(/\\/g, "/").split("/").pop();
  originalName = originalName.replace(/[^A-Za-z0-9 .()_-]/g, "_").slice(0, 150);
  if (!originalName) {
    originalName = "upload." + extension;
  }
  const storedName = Utilities.getUuid() + "_" + originalName;
  return {
    originalName: originalName,
    blob: Utilities.newBlob(bytes, type.mime, storedName)
  };
}

function hasSignature_(bytes, signature) {
  if (bytes.length < signature.length) {
    return false;
  }
  return signature.every(function (value, index) {
    return (bytes[index] & 255) === value;
  });
}

function safeSheetText_(value) {
  const text = String(value);
  return /^[=+\-@]/.test(text) ? "'" + text : text;
}

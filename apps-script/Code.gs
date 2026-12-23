const REGISTRATION_SETTINGS = Object.freeze({
  spreadsheetProperty: "REGISTRATION_SPREADSHEET_ID",
  folderProperty: "REGISTRATION_FOLDER_ID",
  spreadsheetName: "Make Believe — Registration List",
  sheetName: "Registrations",
  folderName: "Make Believe Registrations",
  maxFileBytes: 5 * 1024 * 1024
});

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
    sheet.appendRow(["Submitted at", "Name", "Email", "Uploaded file", "Drive file URL"]);
  }

  Logger.log("Registration sheet: " + spreadsheet.getUrl());
  Logger.log("Private upload folder: " + DriveApp.getFolderById(folderId).getUrl());
}

function doGet() {
  return HtmlService.createHtmlOutputFromFile("Index")
    .setTitle("Make Believe — Join the list")
    .addMetaTag("viewport", "width=device-width, initial-scale=1");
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
  if (!name || name.length > 120 || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    return { ok: false, message: "Enter a valid name and email address." };
  }
  if (payload.consent !== true) {
    return { ok: false, message: "Please confirm the storage notice to continue." };
  }

  const sheet = getRegistrationSheet_();
  let uploadedFile = null;
  let uploadedName = "";

  if (payload.file) {
    const validated = validateUpload_(payload.file);
    if (validated.error) {
      return { ok: false, message: validated.error };
    }
    uploadedName = validated.originalName;
    uploadedFile = DriveApp.getFolderById(getRequiredProperty_(REGISTRATION_SETTINGS.folderProperty))
      .createFile(validated.blob);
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
      uploadedFile ? uploadedFile.getUrl() : ""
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

function getRegistrationSheet_() {
  const spreadsheetId = getRequiredProperty_(REGISTRATION_SETTINGS.spreadsheetProperty);
  const spreadsheet = SpreadsheetApp.openById(spreadsheetId);
  const sheet = spreadsheet.getSheetByName(REGISTRATION_SETTINGS.sheetName);
  if (!sheet) {
    throw new Error("Registration sheet is missing. Run setupStorage again.");
  }
  return sheet;
}

function getRequiredProperty_(key) {
  const value = PropertiesService.getScriptProperties().getProperty(key);
  if (!value) {
    throw new Error("Storage is not initialized. Run setupStorage once in the Apps Script editor.");
  }
  return value;
}

function validateUpload_(file) {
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

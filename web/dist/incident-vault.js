"use strict";

const vaultIterations = 600000;
const vaultVersion = 1;
const vaultEncoder = new TextEncoder();
const vaultDecoder = new TextDecoder();

async function vaultKey(passphrase, salt, usage) {
  const base = await crypto.subtle.importKey(
    "raw", vaultEncoder.encode(passphrase), "PBKDF2", false, ["deriveKey"]
  );
  return crypto.subtle.deriveKey(
    {name: "PBKDF2", salt, iterations: vaultIterations, hash: "SHA-256"},
    base, {name: "AES-GCM", length: 256}, false, [usage]
  );
}

const vaultEncode = bytes => btoa(Array.from(bytes, b => String.fromCharCode(b)).join(""));
const vaultDecode = value => Uint8Array.from(atob(value), c => c.charCodeAt(0));
const vaultContext = vaultEncoder.encode("Aasha incident note v1");

async function encryptIncident(note, passphrase) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const key = await vaultKey(passphrase, salt, "encrypt");
  const ciphertext = await crypto.subtle.encrypt(
    {name: "AES-GCM", iv, additionalData: vaultContext}, key, vaultEncoder.encode(note)
  );
  return {
    version: vaultVersion,
    salt: vaultEncode(salt),
    iv: vaultEncode(iv),
    ciphertext: vaultEncode(new Uint8Array(ciphertext))
  };
}

async function decryptIncident(data, passphrase) {
  if (data?.version !== vaultVersion ||
      !["salt", "iv", "ciphertext"].every(name => typeof data[name] === "string")) {
    throw new Error("Unsupported note format.");
  }
  const salt = vaultDecode(data.salt);
  const iv = vaultDecode(data.iv);
  const ciphertext = vaultDecode(data.ciphertext);
  if (salt.length !== 16 || iv.length !== 12 || ciphertext.length < 16) {
    throw new Error("Invalid note data.");
  }
  const key = await vaultKey(passphrase, salt, "decrypt");
  const bytes = await crypto.subtle.decrypt(
    {name: "AES-GCM", iv, additionalData: vaultContext}, key, ciphertext
  );
  return vaultDecoder.decode(bytes);
}

const vaultElement = id => document.getElementById(id);
const encryptButton = vaultElement("encrypt-note");
encryptButton.addEventListener("click", async () => {
  const status = vaultElement("incident-status");
  const passphraseField = vaultElement("note-passphrase");
  const description = vaultElement("incident-description").value.trim();
  const passphrase = passphraseField.value;
  if (!description || passphrase.length < 12) {
    status.textContent = "Enter a description and a passphrase with at least 12 characters.";
    return;
  }
  const date = vaultElement("incident-date").value || "Not provided";
  encryptButton.disabled = true;
  status.textContent = "Encrypting on this device…";
  try {
    const encrypted = await encryptIncident(`Incident date: ${date}\n\n${description}`, passphrase);
    const file = new Blob([JSON.stringify(encrypted)], {type: "application/json"});
    const url = URL.createObjectURL(file);
    const link = document.createElement("a");
    link.href = url;
    link.download = "aasha-encrypted-note.json";
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    passphraseField.value = "";
    status.textContent = "Encrypted download requested.";
  } catch {
    status.textContent = "Encryption failed. Try again from a secure browser page.";
  } finally {
    encryptButton.disabled = false;
  }
});

const decryptForm = vaultElement("open-note-form");
const decryptOutput = vaultElement("open-note-output");
const notePicker = vaultElement("note-file");
let decryptVersion = 0;
notePicker.addEventListener("change", () => {
  decryptVersion += 1;
  decryptOutput.textContent = "";
});
decryptForm.addEventListener("submit", async event => {
  event.preventDefault();
  const current = ++decryptVersion;
  const file = notePicker.files[0];
  const field = vaultElement("open-passphrase");
  const passphrase = field.value;
  field.value = "";
  decryptOutput.textContent = "";
  if (!file || file.size > 65536) {
    decryptOutput.textContent = "Choose an encrypted Aasha note smaller than 64 KiB.";
    return;
  }
  try {
    const plaintext = await decryptIncident(JSON.parse(await file.text()), passphrase);
    if (current === decryptVersion) decryptOutput.textContent = plaintext;
  } catch {
    if (current === decryptVersion) {
      decryptOutput.textContent = "Could not open this note. Check the file and passphrase.";
    }
  }
});

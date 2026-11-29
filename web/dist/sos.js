"use strict";

const sosStorageKey = "aasha.sos.contacts.v1";
const sosField = id => document.getElementById(id);

function parseSosContacts(input) {
  const contacts = [...new Set(input.split(/\r?\n/).map(line => line.trim().replace(/[ ()-]/g, "")).filter(Boolean))];
  if (contacts.length > 5 || contacts.some(phone => !/^\+[1-9]\d{7,14}$/.test(phone))) {
    throw new Error("Enter up to five numbers with country codes, one per line.");
  }
  return contacts;
}

function buildSosMessage(position) {
  const message = ["SOS emergency. I need help. Please contact me now."];
  if (position) {
    const {latitude, longitude, accuracy} = position.coords;
    const point = `${latitude.toFixed(5)},${longitude.toFixed(5)}`;
    message.push(`My location: https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(point)}`);
    if (Number.isFinite(accuracy)) message.push(`Location accuracy: about ${Math.round(accuracy)} m.`);
  } else {
    message.push("Location unavailable.");
  }
  return message.join("\n");
}

function smsUrl(contacts, message) {
  return `sms:${contacts.join(",")}?body=${encodeURIComponent(message)}`;
}

function getSosPosition() {
  return new Promise(resolve => {
    if (!navigator.geolocation) {
      resolve(null);
      return;
    }
    navigator.geolocation.getCurrentPosition(resolve, () => resolve(null), {
      enableHighAccuracy: true, maximumAge: 0, timeout: 8000
    });
  });
}

const form = sosField("sos-form");
const input = sosField("sos-contacts");
const status = sosField("sos-status");
const result = sosField("sos-result");
const draft = sosField("sos-draft");
const recipients = sosField("sos-recipients");
const send = sosField("send-sos");
const settings = sosField("sos-settings");
const settingsStatus = sosField("contact-status");
const retry = sosField("retry-sos");
let contacts = [];
let preparing = false;
let revision = 0;

try {
  contacts = parseSosContacts(localStorage.getItem(sosStorageKey) || "");
} catch {
  // Contact setup can still be used when device storage is unavailable.
}

function updateContacts() {
  input.value = contacts.join("\n");
  send.disabled = !contacts.length || preparing;
  sosField("contact-summary").textContent = contacts.length
    ? `${contacts.length} emergency contact${contacts.length === 1 ? "" : "s"} ready`
    : "Add your emergency contacts to enable SOS.";
}
settings.open = !contacts.length;
updateContacts();

form.addEventListener("submit", event => {
  event.preventDefault();
  try {
    contacts = parseSosContacts(input.value);
  } catch (error) {
    settingsStatus.textContent = error.message;
    return;
  }
  revision += 1;
  preparing = false;
  result.hidden = true;
  draft.value = "";
  retry.removeAttribute("href");
  recipients.replaceChildren();
  status.textContent = "";
  updateContacts();
  try {
    if (contacts.length) localStorage.setItem(sosStorageKey, contacts.join("\n"));
    else localStorage.removeItem(sosStorageKey);
    settingsStatus.textContent = contacts.length ? "Contacts saved on this device." : "Saved contacts removed.";
  } catch {
    settingsStatus.textContent = "Device storage is unavailable. Changes apply to this open page only.";
  }
});

send.onclick = async () => {
  if (preparing || !contacts.length) return;
  const current = ++revision;
  const targets = [...contacts];
  preparing = true;
  send.disabled = true;
  result.hidden = true;
  status.textContent = "Getting your current location…";
  let position;
  try {
    position = await getSosPosition();
  } catch {
    position = null;
  }
  if (current !== revision) return;

  const message = buildSosMessage(position);
  draft.value = message;
  recipients.replaceChildren();
  for (const phone of targets) {
    const item = document.createElement("li");
    const link = document.createElement("a");
    link.href = smsUrl([phone], message);
    link.textContent = `Open Messages for ${phone}`;
    item.append(link);
    recipients.append(item);
  }

  retry.href = smsUrl(targets, message);
  result.hidden = false;
  status.textContent = position
    ? "SOS draft ready. Confirm recipients and tap Send in Messages."
    : "Location unavailable. The SOS draft is ready without it.";
  preparing = false;
  send.disabled = false;
  retry.click();
};

sosField("copy-sos").onclick = async () => {
  try {
    await navigator.clipboard.writeText(draft.value);
    status.textContent = "Copied. Paste the message into Messages if needed.";
  } catch {
    draft.focus();
    draft.select();
    status.textContent = "Copy the selected message manually.";
  }
};

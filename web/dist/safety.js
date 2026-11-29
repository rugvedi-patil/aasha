"use strict";

const element = id => document.getElementById(id);

function reviewMessage(text) {
  const rules = [
    ["Possible threat", /\bi(?:'ll| will)\s+(?:hurt|kill|find|dox(?:x)?)\s+you\b/i],
    ["Possible threat to share private material", /\b(?:leak|post|share|send)\s+your\s+(?:private\s+)?(?:photos|pictures|address|videos)\b/i],
    ["Possible coercion", /\b(?:pay me|send me money)\b[^\n.!?]{0,80}\bor (?:else|i(?:'ll| will))\b/i],
  ];
  return rules.flatMap(([label, pattern]) => {
    const match = text.match(pattern);
    return match ? [{label, match: match[0]}] : [];
  });
}

element("message-form")?.addEventListener("submit", event => {
  event.preventDefault();
  const text = element("message-text").value.trim();
  const output = element("message-output");
  output.replaceChildren();
  const add = value => {
    const paragraph = document.createElement("p");
    paragraph.textContent = value;
    output.append(paragraph);
  };
  if (!text) {
    add("Enter a message to review.");
    return;
  }
  const findings = reviewMessage(text);
  if (!findings.length) add("No configured phrases matched. Consider the context and any earlier messages.");
  for (const finding of findings) add(`${finding.label}: “${finding.match}”`);
  if (findings.length) add("Consider preserving the message and reviewing the platform’s reporting options.");
});

const imageForm = element("image-form");
if (imageForm) {
  const picker = element("image-file");
  const output = element("image-output");
  let version = 0;
  picker.addEventListener("change", () => {
    version += 1;
    output.textContent = "";
  });
  imageForm.addEventListener("submit", async event => {
    event.preventDefault();
    const current = ++version;
    const file = picker.files[0];
    if (!file || file.size > 10 * 1024 * 1024 ||
        !["image/jpeg", "image/png", "image/webp", "image/gif"].includes(file.type)) {
      output.textContent = "Choose a supported image up to 10 MiB.";
      return;
    }
    output.textContent = "Inspecting the image on this device…";
    try {
      const digest = await crypto.subtle.digest("SHA-256", await file.arrayBuffer());
      const hash = Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
      const bitmap = await createImageBitmap(file);
      const dimensions = `${bitmap.width} × ${bitmap.height}`;
      bitmap.close();
      if (version === current) output.textContent =
        `${file.name}\nDimensions: ${dimensions}\nSHA-256: ${hash}`;
    } catch {
      if (version === current) output.textContent = "The image could not be inspected.";
    }
  });
}

element("buddy-form")?.addEventListener("submit", event => {
  event.preventDefault();
  const note = element("buddy-note").value.trim();
  element("buddy-draft").value = [element("buddy-state").value, note].filter(Boolean).join("\n");
  element("buddy-copy").disabled = false;
  element("buddy-status").textContent = "Draft ready to copy.";
});

element("buddy-copy")?.addEventListener("click", async () => {
  const draft = element("buddy-draft");
  try {
    await navigator.clipboard.writeText(draft.value);
    element("buddy-status").textContent = "Copied. Paste it into a message to your trusted contact.";
  } catch {
    draft.select();
    element("buddy-status").textContent = "Copy the selected text manually.";
  }
});

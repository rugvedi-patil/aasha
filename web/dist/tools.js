"use strict";

function parseWebUrl(value) {
  const url = new URL(value.trim());
  if (url.protocol !== "http:" && url.protocol !== "https:") {
    throw new Error("Use a full HTTP or HTTPS URL.");
  }
  return url;
}

function inspectLink(destination, displayed = "") {
  const url = parseWebUrl(destination);
  const host = url.hostname.replace(/\.$/, "");
  const indicators = [];
  if (displayed.trim()) {
    const shown = parseWebUrl(displayed).hostname.replace(/\.$/, "");
    if (shown !== host) indicators.push(`Displayed host differs: ${shown} → ${host}.`);
  }
  if (url.protocol === "http:") indicators.push("The copied URL uses HTTP.");
  if (url.username || url.password) indicators.push("The URL contains a user-information section before the host.");
  if (host.startsWith("[") || /^\d+(\.\d+){3}$/.test(host)) indicators.push("The destination is an IP address.");
  if (host.split(".").some(label => label.startsWith("xn--"))) indicators.push("The host contains an internationalized label shown in punycode.");
  return {host, indicators, compared: Boolean(displayed.trim())};
}

const linkForm = document.getElementById("link-form");
linkForm?.addEventListener("submit", event => {
  event.preventDefault();
  const output = document.getElementById("link-result");
  output.replaceChildren();
  const add = (tag, text, parent = output) => {
    const item = document.createElement(tag);
    item.textContent = text;
    parent.append(item);
    return item;
  };
  try {
    const result = inspectLink(document.getElementById("destination").value,
      document.getElementById("displayed").value);
    add("h2", `Destination host: ${result.host}`);
    if (result.indicators.length) {
      const list = add("ul", "");
      for (const notice of result.indicators) add("li", notice, list);
    } else add("p", "No configured indicators were found.");
    if (!result.compared) add("p", "Host comparison skipped because no displayed URL was provided.");
    add("p", "Only the supplied URL was inspected. Redirects and page contents were not checked.");
  } catch {
    add("p", "Enter a complete HTTP or HTTPS URL in each field you use.");
  }
});

const incidentForm = document.getElementById("incident-form");
incidentForm?.addEventListener("submit", event => {
  event.preventDefault();
  const description = document.getElementById("incident-description").value.trim();
  const status = document.getElementById("incident-status");
  if (!description) {
    status.textContent = "Enter a description first.";
    return;
  }
  const date = document.getElementById("incident-date").value || "Not provided";
  const blob = new Blob([`Aasha incident note\nIncident date: ${date}\n\n${description}\n`], {type:"text/plain"});
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = "aasha-incident-note.txt";
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
  status.textContent = "Download requested. Check your browser’s downloads.";
});

const dnsButton = document.getElementById("lookup-dns");
if (dnsButton) {
  const destination = document.getElementById("destination");
  const panel = document.getElementById("dns-panel");
  const output = document.getElementById("dns-result");
  let pending;
  const resetLookup = () => {
    pending?.abort();
    pending = undefined;
    output.textContent = "";
    dnsButton.disabled = false;
  };
  destination.addEventListener("input", () => {
    resetLookup();
    panel.hidden = true;
  });
  linkForm.addEventListener("submit", () => {
    resetLookup();
    try {
      const {host} = inspectLink(destination.value, document.getElementById("displayed").value);
      panel.hidden = !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/i.test(host);
    } catch {
      panel.hidden = true;
    }
  });

  dnsButton.addEventListener("click", async () => {
    const {host} = inspectLink(destination.value);
    const request = new AbortController();
    pending = request;
    dnsButton.disabled = true;
    output.textContent = `Looking up ${host}…`;
    const timer = setTimeout(() => request.abort(), 8000);
    try {
      const query = new URL("https://dns.google/resolve");
      query.search = new URLSearchParams({name: host, type: "A"});
      const response = await fetch(query, {signal: request.signal, credentials: "omit", referrerPolicy: "no-referrer"});
      if (!response.ok) throw new Error("DNS provider unavailable");
      const data = await response.json();
      if (pending !== request || panel.hidden) return;
      const records = (data.Answer ?? []).filter(record => record.type === 1);
      if (data.Status === 3) output.textContent = `Google Public DNS returned NXDOMAIN for ${host}.`;
      else if (data.Status !== 0) output.textContent = `Google Public DNS returned DNS status ${data.Status} for ${host}.`;
      else output.textContent = records.length
        ? `A records for ${host}: ${records.map(record => record.data).join(", ")}`
        : `No A records were returned for ${host}.`;
    } catch {
      if (pending === request && !panel.hidden) output.textContent = "DNS lookup could not be completed. Try again.";
    } finally {
      clearTimeout(timer);
      if (pending === request) dnsButton.disabled = false;
    }
  });
}

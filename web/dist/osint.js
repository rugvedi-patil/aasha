"use strict";

function readDomain(value) {
  const domain = value.trim().toLowerCase().replace(/\.$/, "");
  if (domain.length > 253 ||
      !/^(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(domain)) {
    throw new Error("Enter a domain such as example.com.");
  }
  return domain;
}

function breachQuery(domain) {
  const url = new URL("https://haveibeenpwned.com/api/v3/breaches");
  url.search = new URLSearchParams({Domain: domain, IncludeUnverified: "false"});
  return url;
}

function registrationQuery(domain) {
  const tld = domain.split(".").at(-1);
  if (!["com", "net"].includes(tld) || domain.split(".").length !== 2) {
    throw new Error("Enter a registered .com or .net domain without a subdomain.");
  }
  return new URL(`https://rdap.verisign.com/${tld}/v1/domain/${domain}`);
}

function breachMessages(data) {
  if (!Array.isArray(data)) throw new Error("Unexpected response");
  if (data.length === 0) return ["No matching verified breaches were listed for this domain."];
  return [
    ...data.map(breach => `${breach.Title} · ${breach.BreachDate} · Data classes: ${(breach.DataClasses ?? []).join(", ")}`),
    "If you used the affected service, review its notice and change any reused passwords."
  ];
}

function registrationMessages(data) {
  if (!data?.ldhName) throw new Error("Unexpected response");
  const date = data.events?.find(event => event.eventAction === "registration")?.eventDate;
  return [`Registered name: ${data.ldhName}`, `Registration date: ${date || "Not supplied"}`];
}

function bindLookup(id, getQuery, summarize, missing) {
  const form = document.getElementById(id + "-form");
  if (!form) return;
  const output = document.getElementById(id + "-result");
  const input = document.getElementById(id + "-domain");
  const button = form.querySelector("button");
  form.addEventListener("submit", async event => {
    event.preventDefault();
    if (button.disabled) return;
    let url;
    try {
      url = getQuery(readDomain(input.value));
    } catch (error) {
      output.textContent = error.message;
      return;
    }
    button.disabled = true;
    output.textContent = "Looking up the domain…";
    try {
      const response = await fetch(url, {
        credentials: "omit", referrerPolicy: "no-referrer",
        signal: AbortSignal.timeout(10000)
      });
      if (response.status === 404 && missing) {
        output.textContent = missing;
        return;
      }
      if (!response.ok) throw new Error("Provider response error");
      const lines = summarize(await response.json());
      output.replaceChildren(...lines.map(line => {
        const p = document.createElement("p");
        p.textContent = line;
        return p;
      }));
    } catch {
      output.textContent = "The lookup could not be completed. Try again later.";
    } finally {
      button.disabled = false;
    }
  });
}

bindLookup("breach", breachQuery, breachMessages, "");
bindLookup("rdap", registrationQuery, registrationMessages, "The registry returned no matching record.");

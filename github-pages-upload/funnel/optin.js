"use strict";

const form = document.getElementById("optin");
const button = form.querySelector('button[type="submit"]');
const error = document.getElementById("err");
const guide = form.dataset.guide;
const endpoint = Funnel.F.sheetsEndpoint;
const fields = Object.fromEntries(["name", "email", "phone", "instagram"].map((key) => [
  key, { input: document.getElementById(key), error: document.getElementById(key + "-error") }
]));

function showError(message) {
  error.textContent = message;
  error.hidden = !message;
}

function fieldError(field, message) {
  field.error.textContent = message;
  field.error.hidden = !message;
  if (message) field.input.setAttribute("aria-invalid", "true");
  else field.input.removeAttribute("aria-invalid");
}

for (const field of Object.values(fields)) {
  field.input.addEventListener("input", () => fieldError(field, ""));
}

function normalizePhone(value) {
  const text = value.trim();
  // Preserve common punctuation on input while rejecting stray brackets and extensions.
  if (!/^\+?(?:[0-9 .-]|\([0-9]{1,4}\))+$/.test(text)) return "";
  const digits = text.replace(/[^0-9]/g, "");
  if (text.startsWith("+") && !digits.startsWith("1")) {
    return /^[2-9][0-9]{6,14}$/.test(digits) ? "+" + digits : "";
  }
  const national = digits.length === 11 && digits.startsWith("1") ? digits.slice(1) : digits;
  if (text.startsWith("+") && digits.length !== 11) return "";
  return /^[2-9][0-9]{2}[2-9][0-9]{6}$/.test(national) ? "+1" + national : "";
}

const guidePage = "../watch/?g=" + encodeURIComponent(guide);
const downloadPages = {
  schedule: "/baseline/schedule-download/",
  pusher: "/baseline/github-pages-upload/guides/pusher-game-plan.pdf",
  fitness: "/baseline/github-pages-upload/guides/tennis-fitness-plan.pdf"
};

function showOpenGuide(href, moveFocus = false) {
  const panel = document.createElement("div");
  panel.className = "card";
  const title = document.createElement("h2");
  title.textContent = "Your guide is ready";
  const link = document.createElement("a");
  link.className = "btn";
  link.href = href;
  link.textContent = "Open my guide";
  panel.append(title, link);
  form.replaceWith(panel);
  if (moveFocus) link.focus();
}

button.disabled = !Funnel.formEndpoint(endpoint);
if (Funnel.hasGuideAccess?.(guide)) showOpenGuide(guidePage);
else if (button.disabled) showError("Guide requests are temporarily unavailable.");

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (button.disabled) return;

  const data = Object.fromEntries(new FormData(form));
  const name = data.name.trim().replace(/\s+/g, " ");
  const emailText = data.email.trim();
  const at = emailText.lastIndexOf("@");
  const email = at < 0 ? emailText : emailText.slice(0, at) + emailText.slice(at).toLowerCase();
  const phone = normalizePhone(data.phone);
  const instagram = data.instagram.trim().replace(/^@/, "").toLowerCase();
  const errors = {
    name: /\p{L}/u.test(name) && name.length <= 120 ? "" : "Enter your name.",
    email: !fields.email.input.validity.typeMismatch && email.length <= 254 &&
      /^[^\s@.]+(?:\.[^\s@.]+)*@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(email)
      ? "" : "Enter an email address like name@example.com.",
    instagram: /^[a-z0-9._]{1,30}$/.test(instagram) ? "" : "Enter your Instagram username, like @username.",
    phone: phone ? "" : "Enter a 10-digit US or Canadian number, or include + and the country code."
  };
  showError("");
  for (const [key, message] of Object.entries(errors)) fieldError(fields[key], message);
  const firstInvalid = Object.keys(errors).find((key) => errors[key]);
  if (firstInvalid) {
    fields[firstInvalid].input.focus();
    return;
  }

  const previousLabel = button.textContent;
  button.disabled = true;
  button.textContent = "Submitting…";
  const accepted = await Funnel.toEndpoint(endpoint, "lead", {
    ...Funnel.src, name, email, phone, instagram, guide,
    email_updates: data.email_updates === "yes" ? "yes" : "no",
    _gotcha: data._gotcha
  });
  if (!accepted) {
    showError("We couldn’t confirm your request. Try again, or open this page in Safari or Chrome. If you already submitted, message @ap.tennis for the guide.");
    button.disabled = false;
    button.textContent = previousLabel;
    return;
  }

  const savedAccess = Funnel.rememberGuideAccess
    ? Funnel.rememberGuideAccess(guide)
    : Funnel.store.set("unlocked:" + guide, true);
  if (!savedAccess) {
    if (Object.hasOwn(downloadPages, guide)) {
      showOpenGuide(downloadPages[guide], true);
      return;
    }
    showError("Your request was received. Message @ap.tennis for the guide.");
    button.textContent = previousLabel;
    return;
  }
  Funnel.store.set("guide", guide);
  location.assign(guidePage);
});

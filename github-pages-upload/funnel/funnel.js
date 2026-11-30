(function () {
  const F = window.FUNNEL || {};
  const store = {
    get(key) {
      try { return JSON.parse(sessionStorage.getItem("baseline:" + key)); }
      catch { return null; }
    },
    set(key, value) {
      try {
        sessionStorage.setItem("baseline:" + key, JSON.stringify(value));
        return true;
      } catch { return false; }
    }
  };

  const qs = new URLSearchParams(location.search);
  // Attribute campaign fields without copying arbitrary query parameters.
  const src = store.get("source") || {};
  for (const key of ["utm_source", "utm_medium", "utm_campaign", "utm_content", "src"]) {
    if (qs.has(key)) src[key] = qs.get(key).slice(0, 150);
  }
  if (!src.landing) src.landing = location.pathname;
  store.set("source", src);

  function httpsUrl(value) {
    try {
      const url = new URL(value);
      if (url.protocol === "https:" && !url.username && !url.password) return url;
    } catch { /* An unset or malformed URL is unavailable. */ }
    return null;
  }

  function formEndpoint(value) {
    const url = httpsUrl(value);
    return url?.origin === "https://script.google.com" &&
      /^\/macros\/s\/[A-Za-z0-9_-]+\/exec$/.test(url.pathname) && !url.search && !url.hash ? url.href : null;
  }

  let lastAttempt;

  async function toEndpoint(endpoint, kind, data) {
    const url = formEndpoint(endpoint);
    if (!url) return false;

    const fingerprint = JSON.stringify([kind, data]);
    if (lastAttempt?.fingerprint !== fingerprint) {
      const random = crypto.getRandomValues(new Uint8Array(16));
      lastAttempt = { fingerprint, id: Array.from(random, (byte) => byte.toString(16).padStart(2, "0")).join("") };
    }
    const { id } = lastAttempt;
    const frame = document.createElement("iframe");
    const form = document.createElement("form");
    frame.name = "baseline-submit-" + id;
    frame.hidden = true;
    frame.title = "Submission confirmation";
    form.method = "POST";
    form.action = url;
    form.target = frame.name;
    form.hidden = true;
    for (const [name, value] of Object.entries({ ...data, form_kind: kind, submission_id: id })) {
      const input = document.createElement("input");
      input.type = "hidden";
      input.name = name;
      input.value = value ?? "";
      form.append(input);
    }

    return new Promise((resolve) => {
      function finish(ok) {
        clearTimeout(timer);
        window.removeEventListener("message", receive);
        form.remove();
        frame.remove();
        if (ok) lastAttempt = undefined;
        resolve(ok);
      }
      function receive(event) {
        if (!/^https:\/\/(?:script\.google\.com|(?:[a-z0-9-]+-)?script\.googleusercontent\.com)$/.test(event.origin)) return;
        if (event.data?.type === "baseline-save" && event.data.id === id) finish(event.data.ok === true);
      }
      const timer = setTimeout(() => finish(false), 20000);
      window.addEventListener("message", receive);
      try {
        document.body.append(frame, form);
        form.submit();
      } catch {
        finish(false);
      }
    });
  }

  function guideKey() {
    const key = qs.get("g") || store.get("guide");
    return Object.hasOwn(window.GUIDES, key) ? key : window.DEFAULT_GUIDE;
  }

  function hasGuideAccess(key) {
    const storageKey = "unlocked:" + key;
    if (store.get(storageKey) === true) return true;
    try {
      return Number(localStorage.getItem("baseline:" + storageKey)) > Date.now();
    } catch {
      return false;
    }
  }

  function rememberGuideAccess(key) {
    const storageKey = "unlocked:" + key;
    const savedInTab = store.set(storageKey, true);
    try {
      const thirtyDays = 30 * 24 * 60 * 60 * 1000;
      localStorage.setItem("baseline:" + storageKey, String(Date.now() + thirtyDays));
      return true;
    } catch {
      return savedInTab;
    }
  }

  function requireGuide(key) {
    if (hasGuideAccess(key)) return true;
    location.replace("../" + encodeURIComponent(key) + "/");
    return false;
  }

  window.Funnel = {
    F, store, src, httpsUrl, formEndpoint, toEndpoint, guideKey,
    hasGuideAccess, rememberGuideAccess, requireGuide
  };
})();

"use strict";

const guideKey = Funnel.guideKey();

if (Funnel.requireGuide(guideKey)) {
  const guide = window.GUIDES[guideKey];
  document.getElementById("guide-name").textContent = guide.name;
  document.getElementById("pdf").href = guide.pdf;
  document.getElementById("apply-link").href = "../apply/?g=" + encodeURIComponent(guideKey);
  document.getElementById("guide-content").hidden = false;
}

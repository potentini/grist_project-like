// The project view reuses the parent widget connection and the common planning layout.
if (new URLSearchParams(location.search).get("projectPopup") === "1" && window.parent !== window) {
  window.grist = window.parent.projectTimelineBridge();
  document.documentElement.dataset.projectPopup = "true";
}

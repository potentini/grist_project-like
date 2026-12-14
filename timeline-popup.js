// The project view reuses the parent widget connection and the common planning layout.
if (new URLSearchParams(location.search).get("projectPopup") === "1" && window.parent !== window) {
  window.grist = window.parent.projectTimelineBridge();
  document.documentElement.dataset.projectPopup = "true";
}

// Preserve the original Grist connection while an autonomous note window is active.
if (new URLSearchParams(location.search).get("workspaceEmbed") === "1" && window.parent !== window) {
  window.grist = window.parent.workspaceTimelineBridge();
  document.addEventListener("click", event => {
    const link=event.target.closest('a[href]');
    if(!link)return;
    const url=new URL(link.href,location.href);
    if(url.origin===location.origin && url.pathname.endsWith('/index.html')) {
      event.preventDefault();window.parent.returnWorkspaceFromPlanning(url.hash);
    }
  });
}

/* Public GitHub repository tree scanner. No token is used or required. */
(function () {
  const cfg = window.CGTET_CONFIG || {};
  const API = "https://api.github.com";
  const clean = s => String(s || "").replace(/^\/+|\/+$/g, "");
  const ext = p => (p.split(".").pop() || "").toLowerCase();
  const supportedDocs = new Set(["pdf", "png", "jpg", "jpeg", "webp"]);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));

  async function scan() {
    if (!cfg.owner || cfg.owner.includes("YOUR_") || !cfg.repo) {
      throw new Error("पहले assets/js/config.js में GitHub owner सेट करें।");
    }
    const url = `${API}/repos/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/git/trees/${encodeURIComponent(cfg.branch || "main")}?recursive=1`;
    const response = await fetch(url, {headers: {"Accept":"application/vnd.github+json"}, cache:"no-store"});
    if (!response.ok) {
      if (response.status === 404) throw new Error("Repository/branch नहीं मिला या Repository public नहीं है।");
      if (response.status === 403) throw new Error("GitHub API rate limit या access समस्या। थोड़ी देर बाद पुनः प्रयास करें।");
      throw new Error(`GitHub API त्रुटि: ${response.status}`);
    }
    const data = await response.json();
    if (data.truncated) throw new Error("Repository tree बहुत बड़ा है; GitHub ने सूची अधूरी लौटाई।");
    const root = clean(cfg.rootPath);
    const prefix = root ? root + "/" : "";
    const entries = (data.tree || []).filter(x => x.type === "blob" && x.path.startsWith(prefix))
      .map(x => ({...x, path: x.path.slice(prefix.length)}))
      .filter(x => x.path && !x.path.startsWith(".github/") && !x.path.startsWith("assets/"));
    const under = (folder, file) => file.path.toLowerCase().startsWith(folder.toLowerCase() + "/");
    const tests = entries.filter(f => under("tests", f) && ext(f.path) === "html");
    const books = entries.filter(f => under("pdf/books", f) && supportedDocs.has(ext(f.path)));
    const notes = entries.filter(f => under("pdf/notes", f) && supportedDocs.has(ext(f.path)));
    const papers = entries.filter(f => under("pdf/old-paper", f) && supportedDocs.has(ext(f.path)));
    return {tests, books, notes, papers, scannedAt: new Date()};
  }

  function rawUrl(path) {
    const p = clean(cfg.rootPath);
    const full = [p, path].filter(Boolean).join("/");
    return `https://raw.githubusercontent.com/${encodeURIComponent(cfg.owner)}/${encodeURIComponent(cfg.repo)}/${encodeURIComponent(cfg.branch || "main")}/${full.split("/").map(encodeURIComponent).join("/")}`;
  }
  function pageUrl(path) {
    const p = clean(cfg.rootPath);
    const full = [p, path].filter(Boolean).join("/");
    return `https://${cfg.owner}.github.io/${encodeURIComponent(cfg.repo)}/${full.split("/").map(encodeURIComponent).join("/")}`;
  }
  window.CGTET_SCANNER = {scan, rawUrl, pageUrl, esc};
})();
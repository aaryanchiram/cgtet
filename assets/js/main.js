
(function () {
  const $ = id => document.getElementById(id);
  let result = null, currentKind = "books";
  let pdfjs = null, pdfDoc = null, currentPage = 1;
  let rendering = false, pendingPage = null;
  const thumbCache = new Map();

  const esc = window.CGTET_SCANNER.esc;
  const fmt = n => new Intl.NumberFormat("hi-IN").format(n);
  const fileName = p => p.split("/").pop().replace(/\.[^.]+$/, "").replace(/[-_]/g, " ");
  const ext = p => (p.split(".").pop() || "").toLowerCase();
  const link = f => window.CGTET_SCANNER.rawUrl(f.path);

  // PDF.js को जरूरत पड़ने पर लोड करें
  function loadPDFJS() {
    if (pdfjs) return Promise.resolve(pdfjs);

    if (window.pdfjsLib) {
      pdfjs = window.pdfjsLib;
      pdfjs.GlobalWorkerOptions.workerSrc =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
      return Promise.resolve(pdfjs);
    }

    return new Promise((resolve, reject) => {
      const script = document.createElement("script");
      script.src =
        "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.min.js";

      script.onload = () => {
        pdfjs = window.pdfjsLib;
        pdfjs.GlobalWorkerOptions.workerSrc =
          "https://cdnjs.cloudflare.com/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js";
        resolve(pdfjs);
      };

      script.onerror = () => reject(new Error("PDF Reader लोड नहीं हो पाया।"));
      document.head.appendChild(script);
    });
  }

  // Reader और Book Thumbnail की CSS
  function addStyles() {
    if ($("ebookStyles")) return;

    const style = document.createElement("style");
    style.id = "ebookStyles";
    style.textContent = `
      .ebook-grid {
        display:grid;
        grid-template-columns:repeat(auto-fill,minmax(175px,1fr));
        gap:18px;
        margin:15px 0 25px;
      }
      .ebook-card {
        background:#fff;
        border:1px solid #e6e9e5;
        border-radius:13px;
        overflow:hidden;
        box-shadow:0 3px 12px rgba(0,0,0,.05);
      }
      .ebook-open {
        display:block;
        width:100%;
        padding:0;
        border:0;
        background:#f2f5f2;
        cursor:pointer;
        color:#123c35;
        text-align:left;
      }
      .ebook-cover {
        width:100%;
        aspect-ratio:3/4;
        display:flex;
        align-items:center;
        justify-content:center;
        overflow:hidden;
        background:#e9efeb;
      }
      .ebook-cover canvas {
        display:block;
        width:100%;
        height:100%;
        object-fit:contain;
        background:white;
      }
      .ebook-loading {font-size:13px;color:#52665e;padding:15px;text-align:center}
      .ebook-info {padding:12px}
      .ebook-title {
        display:block;
        font-weight:700;
        font-size:14px;
        line-height:1.5;
        color:#183e35;
        overflow-wrap:anywhere;
      }
      .ebook-path {display:block;font-size:10px;color:#77827c;margin-top:5px;overflow-wrap:anywhere}
      .ebook-actions {display:flex;gap:7px;padding:0 12px 12px}
      .ebook-btn {
        border:0;border-radius:7px;padding:9px 8px;
        font-size:12px;font-weight:700;cursor:pointer;
        flex:1;text-align:center;
      }
      .ebook-read {background:#123c35;color:white}
      .ebook-download {background:#e8f1eb;color:#123c35}
      .ebook-modal {
        display:none;position:fixed;inset:0;z-index:99999;
        background:rgba(0,0,0,.94);color:white;
        flex-direction:column;
      }
      .ebook-modal.show {display:flex}
      .ebook-toolbar {
        display:flex;align-items:center;justify-content:space-between;
        gap:8px;padding:10px;background:#123c35;flex-wrap:wrap;
      }
      .ebook-toolbar button {
        border:0;border-radius:6px;padding:8px 11px;
        background:#fff;color:#123c35;font-weight:700;cursor:pointer;
      }
      .ebook-toolbar button:disabled {opacity:.4;cursor:not-allowed}
      .ebook-bookname {font-size:13px;max-width:35%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
      .ebook-stage {
        flex:1;overflow:auto;display:flex;justify-content:center;
        align-items:flex-start;padding:15px;
      }
      .ebook-stage canvas {
        max-width:100%;height:auto;background:white;
        box-shadow:0 2px 15px rgba(255,255,255,.15);
      }
      .ebook-status {text-align:center;padding:8px;font-size:13px;color:#ddd}
      .ebook-page-input {width:48px;padding:7px;border-radius:5px;border:0;text-align:center}
      @media(max-width:480px) {
        .ebook-grid {grid-template-columns:repeat(2,minmax(0,1fr));gap:10px}
        .ebook-toolbar {justify-content:center}
        .ebook-bookname {max-width:100%;width:100%;text-align:center}
        .ebook-toolbar button {padding:7px 9px;font-size:12px}
        .ebook-cover {aspect-ratio:3/4}
      }
    `;
    document.head.appendChild(style);
  }

  // eBook Reader बनाएं
  function createReader() {
    if ($("ebookModal")) return;

    const modal = document.createElement("div");
    modal.id = "ebookModal";
    modal.className = "ebook-modal";

    modal.innerHTML = `
      <div class="ebook-toolbar">
        <span class="ebook-bookname" id="ebookName">eBook Reader</span>
        <button id="ebookClose">✕ बंद करें</button>
        <button id="ebookPrev">❮ पिछला</button>
        <span>
          <input id="ebookPage" class="ebook-page-input" type="number" min="1" value="1">
          / <span id="ebookTotal">—</span>
        </span>
        <button id="ebookNext">अगला ❯</button>
        <button id="ebookZoomOut">−</button>
        <button id="ebookZoomIn">+</button>
        <button id="ebookFull">⛶ Full Screen</button>
        <button id="ebookDownload">⬇ Download</button>
      </div>
      <div class="ebook-stage" id="ebookStage">
        <canvas id="ebookCanvas"></canvas>
      </div>
      <div class="ebook-status" id="ebookStatus" role="status">PDF लोड हो रही है...</div>
    `;

    document.body.appendChild(modal);

    $("ebookClose").onclick = closeReader;

    $("ebookPrev").onclick = () => showPage(currentPage - 1);
    $("ebookNext").onclick = () => showPage(currentPage + 1);

    $("ebookPage").onchange = () => {
      showPage(Number($("ebookPage").value));
    };

    $("ebookZoomIn").onclick = () => {
      zoom = Math.min(zoom + 0.2, 3);
      showPage(currentPage);
    };

    $("ebookZoomOut").onclick = () => {
      zoom = Math.max(zoom - 0.2, 0.5);
      showPage(currentPage);
    };

    $("ebookFull").onclick = async () => {
      try {
        if (!document.fullscreenElement) {
          await modal.requestFullscreen();
        } else {
          await document.exitFullscreen();
        }
      } catch (e) {
        $("ebookStatus").textContent = "Full Screen उपलब्ध नहीं है।";
      }
    };

    $("ebookDownload").onclick = () => {
      if (activeFile) downloadPDF(activeFile);
    };

    modal.addEventListener("click", e => {
      if (e.target === modal) closeReader();
    });

    document.addEventListener("keydown", e => {
      if (!$("ebookModal").classList.contains("show")) return;
      if (e.key === "Escape") closeReader();
      if (e.key === "ArrowRight") showPage(currentPage + 1);
      if (e.key === "ArrowLeft") showPage(currentPage - 1);
    });
  }

  let zoom = 1;
  let activeFile = null;

  function closeReader() {
    const modal = $("ebookModal");
    if (!modal) return;
    modal.classList.remove("show");

    if (document.fullscreenElement) {
      document.exitFullscreen().catch(() => {});
    }

    if (pdfDoc) {
      pdfDoc.destroy().catch(() => {});
      pdfDoc = null;
    }
    activeFile = null;
  }

  // PDF का पेज दिखाएं
  async function showPage(page) {
    if (!pdfDoc) return;

    page = Math.max(1, Math.min(page, pdfDoc.numPages));

    if (rendering) {
      pendingPage = page;
      return;
    }

    rendering = true;
    currentPage = page;

    const canvas = $("ebookCanvas");
    const ctx = canvas.getContext("2d");

    try {
      const pdfPage = await pdfDoc.getPage(page);
      const viewport = pdfPage.getViewport({ scale: 1.35 * zoom });

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await pdfPage.render({
        canvasContext: ctx,
        viewport: viewport
      }).promise;

      $("ebookPage").value = page;
      $("ebookTotal").textContent = pdfDoc.numPages;
      $("ebookStatus").textContent =
        `पेज ${fmt(page)} / ${fmt(pdfDoc.numPages)}`;

      $("ebookPrev").disabled = page <= 1;
      $("ebookNext").disabled = page >= pdfDoc.numPages;
    } catch (e) {
      $("ebookStatus").textContent = "पेज दिखाने में समस्या: " + e.message;
    } finally {
      rendering = false;
      if (pendingPage !== null) {
        const next = pendingPage;
        pendingPage = null;
        showPage(next);
      }
    }
  }

  // PDF खोलें
  async function openBook(file) {
    addStyles();
    createReader();

    activeFile = file;
    zoom = 1;
    currentPage = 1;
    pendingPage = null;

    $("ebookModal").classList.add("show");
    $("ebookName").textContent = fileName(file.path);
    $("ebookStatus").textContent = "PDF डाउनलोड और लोड हो रही है...";
    $("ebookCanvas").width = 0;
    $("ebookCanvas").height = 0;

    try {
      const lib = await loadPDFJS();

      const loadingTask = lib.getDocument({
        url: link(file),
        withCredentials: false
      });

      pdfDoc = await loadingTask.promise;

      $("ebookPage").max = pdfDoc.numPages;
      $("ebookTotal").textContent = pdfDoc.numPages;

      await showPage(1);
    } catch (e) {
      $("ebookStatus").textContent =
        "PDF नहीं खुल पाई। इंटरनेट, PDF फाइल या GitHub URL जाँचें।";
      console.error(e);
    }
  }

  // वास्तविक PDF डाउनलोड
  async function downloadPDF(file) {
    const btn = $("ebookDownload");
    if (btn) btn.disabled = true;

    try {
      const response = await fetch(link(file));
      if (!response.ok) throw new Error("Download failed");

      const blob = await response.blob();
      const url = URL.createObjectURL(blob);
      const a = document.createElement("a");

      a.href = url;
      a.download = file.path.split("/").pop();
      document.body.appendChild(a);
      a.click();
      a.remove();

      setTimeout(() => URL.revokeObjectURL(url), 30000);
    } catch (e) {
      // वैकल्पिक तरीका
      window.open(link(file), "_blank", "noopener");
      alert("सीधा डाउनलोड उपलब्ध नहीं हुआ। PDF नए टैब में खोल दी गई है।");
    } finally {
      if (btn) btn.disabled = false;
    }
  }

  // पहले पेज का Thumbnail
  async function makeThumbnail(file, canvas) {
    if (thumbCache.has(file.path)) {
      const img = document.createElement("img");
      img.src = thumbCache.get(file.path);
      img.alt = fileName(file.path);
      img.style.cssText = "width:100%;height:100%;object-fit:contain";
      canvas.replaceWith(img);
      return;
    }

    try {
      const lib = await loadPDFJS();
      const doc = await lib.getDocument({url:link(file)}).promise;
      const page = await doc.getPage(1);
      const viewport = page.getViewport({scale:0.65});

      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({
        canvasContext:canvas.getContext("2d"),
        viewport
      }).promise;

      const data = canvas.toDataURL("image/jpeg", 0.8);
      thumbCache.set(file.path, data);
      await doc.destroy();
    } catch (e) {
      canvas.replaceWith(Object.assign(document.createElement("div"), {
        className:"ebook-loading",
        textContent:"📕 PDF Cover"
      }));
    }
  }

  function renderTests(items) {
    $("testsList").innerHTML = items.length
      ? items.map(f => `
        <a class="file-card" target="_blank" rel="noopener"
           href="${window.CGTET_SCANNER.pageUrl(f.path)}">
          <div class="file-top">
            <span class="file-icon">📝</span>
            <span><b>${esc(fileName(f.path))}</b><small>${esc(f.path)}</small></span>
          </div>
        </a>`).join("")
      : '<div class="empty">अभी tests/ फोल्डर में कोई HTML टेस्ट नहीं मिला।</div>';
  }

  function groupFiles(items, root) {
    const groups = {};
    items.forEach(f => {
      const parts = f.path.split("/");
      const rootParts = root.split("/");
      let i = -1;

      for (let j = 0; j <= parts.length - rootParts.length; j++) {
        if (rootParts.every((part, n) =>
          parts[j + n].toLowerCase() === part.toLowerCase()
        )) {
          i = j + rootParts.length - 1;
          break;
        }
      }

      const key = i >= 0
        ? parts.slice(i + 1, -1).join(" / ") || "अन्य सामग्री"
        : "अन्य सामग्री";

      (groups[key] ||= []).push(f);
    });
    return groups;
  }

  // PDF और अन्य फाइलों की सूची
  function renderGroups(items, root, target) {
    const groups = groupFiles(items, root);
    const keys = Object.keys(groups).sort((a,b) => a.localeCompare(b,"hi"));

    $(target).innerHTML = keys.length
      ? keys.map(k => {
        const sorted = groups[k].sort((a,b) => a.path.localeCompare(b.path));
        const pdfs = sorted.filter(f => ext(f.path) === "pdf");
        const others = sorted.filter(f => ext(f.path) !== "pdf");

        const pdfCards = pdfs.map((f, index) => {
          const id = `pdfThumb${target}${index}${Math.abs(f.path.length)}`;
          return `
            <article class="ebook-card">
              <button class="ebook-open" type="button"
                data-open-pdf="${esc(f.path)}">
                <div class="ebook-cover">
                  <canvas id="${id}"></canvas>
                </div>
                <div class="ebook-info">
                  <span class="ebook-title">${esc(fileName(f.path))}</span>
                  <small class="ebook-path">${esc(f.path)}</small>
                </div>
              </button>
              <div class="ebook-actions">
                <button class="ebook-btn ebook-read" type="button"
                  data-open-pdf="${esc(f.path)}">📖 पढ़ें</button>
                <button class="ebook-btn ebook-download" type="button"
                  data-download-pdf="${esc(f.path)}">⬇ डाउनलोड</button>
              </div>
            </article>`;
        }).join("");

        const otherRows = others.map(f => `
          <li>
            <a href="${link(f)}" target="_blank" rel="noopener">
              ${ext(f.path).startsWith("jp") || ["png","webp"].includes(ext(f.path)) ? "🖼️" : "📄"}
              ${esc(fileName(f.path))}
            </a>
            <span>${esc(ext(f.path).toUpperCase())}</span>
          </li>`).join("");

        return `
          <article class="folder-card">
            <div class="folder-head">
              <span class="folder-emoji">📁</span>
              <span><b>${esc(k)}</b>
              <small>${sorted.length} फाइलें</small></span>
            </div>
            ${pdfCards ? `<div class="ebook-grid">${pdfCards}</div>` : ""}
            ${otherRows ? `<ul>${otherRows}</ul>` : ""}
          </article>`;
      }).join("")
      : '<div class="empty">इस श्रेणी में अभी कोई सामग्री नहीं मिली। GitHub में संबंधित फोल्डर में फाइलें जोड़ें।</div>';

    // Thumbnail और buttons के event
    $(target).querySelectorAll("[data-open-pdf]").forEach(btn => {
      btn.addEventListener("click", () => {
        const file = items.find(f => f.path === btn.dataset.openPdf);
        if (file) openBook(file);
      });
    });

    $(target).querySelectorAll("[data-download-pdf]").forEach(btn => {
      btn.addEventListener("click", () => {
        const file = items.find(f => f.path === btn.dataset.downloadPdf);
        if (file) downloadPDF(file);
      });
    });

    pdfsLoop:
    for (const f of items.filter(x => ext(x.path) === "pdf")) {
      const canvas = $(target).querySelectorAll(".ebook-cover canvas");
      // नीचे प्रत्येक कार्ड के canvas को उसके संबंधित PDF से जोड़ें
      const card = Array.from($(target).querySelectorAll(".ebook-card"))
        .find(c => c.querySelector(`[data-open-pdf="${CSS.escape(f.path)}"]`));
      if (card) {
        const cv = card.querySelector("canvas");
        if (cv) makeThumbnail(f, cv);
      }
    }
  }

  function renderMaterials() {
    renderGroups(result[currentKind], "pdf/" + currentKind, "materialsList");
  }

  function render() {
    addStyles();

    $("testCount").textContent = fmt(result.tests.length);
    $("paperCount").textContent = fmt(result.papers.length);
    $("materialCount").textContent = fmt(result.books.length + result.notes.length);

    renderTests(result.tests);
    renderGroups(result.papers, "pdf/old-paper", "papersList");
    renderMaterials();

    $("scanStatus").textContent =
      `स्कैन सफल • ${result.tests.length} टेस्ट • ${result.papers.length} प्रश्नपत्र • ${result.books.length + result.notes.length} अध्ययन सामग्री फाइलें`;

    $("lastScan").textContent =
      "अंतिम स्कैन: " + result.scannedAt.toLocaleString("hi-IN");
  }

  async function refresh() {
    $("scanStatus").textContent = "GitHub से फाइलों की सूची स्कैन हो रही है…";
    $("refreshBtn").disabled = true;

    try {
      result = await window.CGTET_SCANNER.scan();
      render();
    } catch (e) {
      $("scanStatus").textContent = e.message;
      $("testsList").innerHTML =
        $("papersList").innerHTML =
        $("materialsList").innerHTML =
        `<div class="empty">${esc(e.message)}<br><br>config.js में Repository विवरण जाँचें।</div>`;
    } finally {
      $("refreshBtn").disabled = false;
    }
  }

  document.querySelectorAll(".tab").forEach(btn => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".tab").forEach(x => x.classList.remove("active"));
      btn.classList.add("active");
      currentKind = btn.dataset.kind;
      if (result) renderMaterials();
    });
  });

  $("refreshBtn").addEventListener("click", refresh);
  $("menuBtn").addEventListener("click", () => $("nav").classList.toggle("open"));

  refresh();
})();

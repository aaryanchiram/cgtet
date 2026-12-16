(function(){
 const $ = id => document.getElementById(id);
 let result = null, currentKind = "books";
 const esc = window.CGTET_SCANNER.esc;
 const fileName = p => p.split("/").pop().replace(/\.[^.]+$/, "").replace(/[-_]/g," ");
 const fmt = n => new Intl.NumberFormat("hi-IN").format(n);
 const icon = p => ({pdf:"📕",png:"🖼️",jpg:"🖼️",jpeg:"🖼️",webp:"🖼️",html:"📝"}[(p.split(".").pop()||"").toLowerCase()] || "📄");
 const link = f => window.CGTET_SCANNER.rawUrl(f.path);
 function renderTests(items){
   $("testsList").innerHTML = items.length ? items.map(f=>`<a class="file-card" target="_blank" rel="noopener" href="${window.CGTET_SCANNER.pageUrl(f.path)}"><div class="file-top"><span class="file-icon">📝</span><span><b>${esc(fileName(f.path))}</b><small>${esc(f.path)}</small></span></div></a>`).join("") : '<div class="empty">अभी tests/ फोल्डर में कोई HTML टेस्ट नहीं मिला।</div>';
 }
 function groupFiles(items, root){
   const groups = {};
   items.forEach(f=>{
     const parts=f.path.split("/");
     const i=parts.findIndex(p=>p.toLowerCase()===root.toLowerCase());
     const key=parts.slice(i+1,-1).join(" / ") || "अन्य सामग्री";
     (groups[key] ||= []).push(f);
   });
   return groups;
 }
 function renderGroups(items, root, target){
   const groups=groupFiles(items,root), keys=Object.keys(groups).sort((a,b)=>a.localeCompare(b,"hi"));
   $(target).innerHTML = keys.length ? keys.map(k=>{
     const rows=groups[k].sort((a,b)=>a.path.localeCompare(b.path)).map(f=>`<li><a href="${link(f)}" target="_blank" rel="noopener">${icon(f.path)} ${esc(fileName(f.path))}</a><span>${esc(f.path.split(".").pop().toUpperCase())}</span></li>`).join("");
     return `<article class="folder-card"><div class="folder-head"><span class="folder-emoji">📁</span><span><b>${esc(k)}</b><small>${groups[k].length} फाइलें</small></span></div><ul>${rows}</ul></article>`;
   }).join("") : '<div class="empty">इस श्रेणी में अभी कोई सामग्री नहीं मिली। GitHub में संबंधित फोल्डर में फाइलें जोड़ें।</div>';
 }
 function render(){
   $("testCount").textContent=fmt(result.tests.length);
   $("paperCount").textContent=fmt(result.papers.length);
   $("materialCount").textContent=fmt(result.books.length+result.notes.length);
   renderTests(result.tests); renderGroups(result.papers,"old-paper","papersList"); renderMaterials();
   $("scanStatus").textContent=`स्कैन सफल • ${result.tests.length} टेस्ट • ${result.papers.length} प्रश्नपत्र • ${result.books.length+result.notes.length} अध्ययन सामग्री फाइलें`;
   $("lastScan").textContent="अंतिम स्कैन: "+result.scannedAt.toLocaleString("hi-IN");
 }
 function renderMaterials(){renderGroups(result[currentKind],currentKind,"materialsList");}
 async function refresh(){
   $("scanStatus").textContent="GitHub से फाइलों की सूची स्कैन हो रही है…";
   $("refreshBtn").disabled=true;
   try{result=await window.CGTET_SCANNER.scan();render();}
   catch(e){$("scanStatus").textContent=e.message;$("testsList").innerHTML=$("papersList").innerHTML=$("materialsList").innerHTML=`<div class="empty">${esc(e.message)}<br><br>config.js में Repository विवरण जाँचें और सुनिश्चित करें कि Repository public है।</div>`;}
   finally{$("refreshBtn").disabled=false;}
 }
 document.querySelectorAll(".tab").forEach(btn=>btn.addEventListener("click",()=>{
   document.querySelectorAll(".tab").forEach(x=>x.classList.remove("active"));btn.classList.add("active");currentKind=btn.dataset.kind;if(result)renderMaterials();
 }));
 $("refreshBtn").addEventListener("click",refresh);
 $("menuBtn").addEventListener("click",()=>$("nav").classList.toggle("open"));
 refresh();
})();
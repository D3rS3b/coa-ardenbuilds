// Arden Builds — SPA estática (sin build) para GitHub Pages
const app = document.getElementById("app");
const tip = document.getElementById("tip");
const qInput = document.getElementById("q");

const state = { index: null, classes: {}, builds: {}, filters: { cls: "", role: "", type: "", sort: "score", q: "" } };
const ROLE_ES = { dps: "DPS", tank: "Tanque", healer: "Sanador", support: "Apoyo" };
const TYPE_ES = { pve: "PvE", pvp: "PvP", leveling: "Subida de nivel", open_world: "Mundo abierto" };
const SEC_ES = { overview: "Resumen", talents: "Talentos", rotation: "Rotación", stats: "Estadísticas", macros: "Macros", tips: "Consejos", gear: "Equipo", leveling: "Subida de nivel", enchants: "Encantamientos", pvp: "PvP" };

// ---------- utilidades ----------
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
const fmt = (n) => (n >= 1000 ? (n / 1000).toFixed(1).replace(/\.0$/, "") + "k" : String(n));
const date = (s) => new Date(s).toLocaleDateString("es-ES", { day: "numeric", month: "short", year: "numeric" });
const iconCls = (name) => "ci-" + String(name || "").toLowerCase().replace(/[^a-z0-9_-]/g, "_");
// Icono: "nombre" = sprite, "@archivo" = assets/icons/archivo.jpg, "" = genérico
const icon = (name, extra = "") => {
  if (!name) return `<span class="icon ${extra}"><img src="assets/icons/inv_misc_questionmark.jpg" alt="" loading="lazy"></span>`;
  if (name[0] === "@") return `<span class="icon ${extra}"><img src="assets/icons/${esc(name.slice(1))}.jpg" alt="" loading="lazy"></span>`;
  return `<span class="icon ${extra}"><span class="coa-icon ${iconCls(name)}"></span></span>`;
};
const classOf = (slug) => state.index.classes.find((c) => c.slug === slug);
const CLASS_ICONS = new Set(["barbarian", "chronomancer", "cultist", "guardian", "necromancer", "pyromancer", "ranger", "reaper", "starcaller", "stormbringer", "suncleric", "tinker", "witchdoctor", "witchhunter"]);
// Iconos de clase que no están en el sprite (obtenidos de ardenwow.com)
const CLASS_PNG = new Set(["bloodmage", "felsworn", "knight-of-xoroth", "primalist", "runemaster", "templar", "venomancer"]);
function classIcon(c, extra = "") {
  const k = c.slug.replace(/-/g, "");
  if (CLASS_ICONS.has(k)) return icon("class-" + k, extra);
  if (CLASS_PNG.has(c.slug)) return `<span class="icon ${extra}"><img src="assets/classes/${c.slug}.png" alt="" loading="lazy"></span>`;
  return `<span class="icon ${extra}" style="display:grid;place-items:center;background:linear-gradient(135deg,${c.color}55,#0b0d12);color:${c.color};font:700 18px Cinzel,serif">${esc(c.name[0])}</span>`;
}
async function getJSON(url) {
  const r = await fetch(url);
  if (!r.ok) throw new Error(`${r.status} ${url}`);
  return r.json();
}
const loadClass = async (slug) => (state.classes[slug] ??= await getJSON(`data/classes/${slug}.json`));
const loadBuild = async (id) => (state.builds[id] ??= await getJSON(`data/builds/${id}.json`));

// ---------- markdown mínimo y seguro ----------
function inline(s, ctx) {
  const codes = [];
  s = s.replace(/`([^`]+)`/g, (_, c) => `\u0000${codes.push(c) - 1}\u0000`);
  s = esc(s);
  s = s.replace(/!?\[([^\]]*)\]\(([^)\s]+)\)/g, (m, text, href) => {
    href = href.replace(/&amp;/g, "&");
    let mm = href.match(/^coa-skill:([a-z-]+):(\d+)$/) || href.match(/db\.ascension\.gg\/\?spell=(\d+)/);
    if (mm) {
      const id = mm[2] || mm[1];
      return `<a class="skill" href="https://db.ascension.gg/?spell=${id}" target="_blank" rel="noopener" data-skill="${id}" data-cls="${esc(mm[2] ? mm[1] : ctx.cls)}">${skillIcon(id, ctx)}${text}</a>`;
    }
    if (!/^https?:\/\//i.test(href)) return text;
    return `<a href="${esc(href)}" target="_blank" rel="noopener nofollow">${text || esc(href)}</a>`;
  });
  s = s.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>").replace(/__([^_]+)__/g, "<strong>$1</strong>");
  s = s.replace(/(^|[^*\w])\*([^*\n]+)\*(?!\w)/g, "$1<em>$2</em>").replace(/(^|[^\w])_([^_\n]+)_(?!\w)/g, "$1<em>$2</em>");
  s = s.replace(/~~([^~]+)~~/g, "<del>$1</del>");
  s = s.replace(/(^|[\s(])(https?:\/\/[^\s<]+)/g, (m, pre, u) => `${pre}<a href="${u}" target="_blank" rel="noopener nofollow">${u.length > 60 ? u.slice(0, 57) + "…" : u}</a>`);
  return s.replace(/\u0000(\d+)\u0000/g, (_, i) => `<code>${esc(codes[i])}</code>`);
}
function skillIcon(id, ctx) {
  const sk = ctx.skills?.[id];
  return sk ? icon(sk.i) : "";
}
function md(src, ctx) {
  const lines = src.replace(/\r/g, "").split("\n");
  let out = "", i = 0, para = [];
  const flush = () => { if (para.length) { out += `<p>${para.map((l) => inline(l, ctx)).join("<br>")}</p>`; para = []; } };
  while (i < lines.length) {
    const l = lines[i];
    if (/^```/.test(l)) {
      flush(); const buf = []; i++;
      while (i < lines.length && !/^```/.test(lines[i])) buf.push(lines[i++]);
      i++; out += `<pre><button class="btn copy" data-copy>Copiar</button><code>${esc(buf.join("\n"))}</code></pre>`; continue;
    }
    let m;
    if ((m = l.match(/^(#{1,6})\s+(.*)$/))) { flush(); const lv = Math.min(m[1].length + 1, 4); out += `<h${lv}>${inline(m[2], ctx)}</h${lv}>`; i++; continue; }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(l)) { flush(); out += "<hr>"; i++; continue; }
    if (/^\s*>/.test(l)) { flush(); const buf = []; while (i < lines.length && /^\s*>/.test(lines[i])) buf.push(lines[i++].replace(/^\s*>\s?/, "")); out += `<blockquote>${md(buf.join("\n"), ctx)}</blockquote>`; continue; }
    if (/^\s*\|.*\|\s*$/.test(l) && /^\s*\|?[\s:|-]+\|?\s*$/.test(lines[i + 1] || "") && /-/.test(lines[i + 1] || "")) {
      flush(); const row = (r) => r.trim().replace(/^\||\|$/g, "").split("|").map((c) => c.trim());
      const head = row(l); i += 2; let t = `<table><tr>${head.map((h) => `<th>${inline(h, ctx)}</th>`).join("")}</tr>`;
      while (i < lines.length && /^\s*\|/.test(lines[i])) t += `<tr>${row(lines[i++]).map((c) => `<td>${inline(c, ctx)}</td>`).join("")}</tr>`;
      out += t + "</table>"; continue;
    }
    if (/^\s*([-*+]|\d+[.)])\s+/.test(l)) {
      flush(); const ordered = /^\s*\d/.test(l); let html = "";
      while (i < lines.length && (/^\s*([-*+]|\d+[.)])\s+/.test(lines[i]) || (/^\s{2,}\S/.test(lines[i]) && html))) {
        const cur = lines[i++]; const indent = cur.match(/^\s*/)[0].length;
        const text = cur.replace(/^\s*([-*+]|\d+[.)])\s+/, "");
        html += `<li${indent >= 2 ? ' style="margin-left:1.2em"' : ""}>${inline(text.trim(), ctx)}</li>`;
      }
      out += ordered ? `<ol>${html}</ol>` : `<ul>${html}</ul>`; continue;
    }
    if (!l.trim()) { flush(); i++; continue; }
    para.push(l); i++;
  }
  flush();
  return out;
}

// ---------- tooltip ----------
function showTip(html, ev) {
  tip.innerHTML = html; tip.hidden = false; moveTip(ev);
}
function moveTip(ev) {
  const pad = 14, w = tip.offsetWidth, h = tip.offsetHeight;
  let x = ev.clientX + pad, y = ev.clientY + pad;
  if (x + w > innerWidth - 8) x = ev.clientX - w - pad;
  if (y + h > innerHeight - 8) y = ev.clientY - h - pad;
  tip.style.left = Math.max(8, x) + "px"; tip.style.top = Math.max(8, y) + "px";
}
const hideTip = () => (tip.hidden = true);
function skillTip(sk, extra = "") {
  return `<div class="th">${icon(sk.i)}<div><b>${esc(sk.n)}</b><small>${esc([sk.r, sk.t].filter(Boolean).join(" · "))}</small></div></div><p>${esc(sk.d || "Sin descripción.")}</p>${extra}`;
}
document.addEventListener("mouseover", async (ev) => {
  const sEl = ev.target.closest("[data-skill]");
  const nEl = ev.target.closest("[data-node]");
  if (sEl) {
    const cls = sEl.dataset.cls; let sk;
    try { sk = cls && (await loadClass(cls)).skills[sEl.dataset.skill]; } catch {}
    if (!sk) for (const c of Object.values(state.classes)) if (c.skills[sEl.dataset.skill]) { sk = c.skills[sEl.dataset.skill]; break; }
    if (sk && sEl.matches(":hover")) showTip(skillTip(sk), ev);
  } else if (nEl) {
    const n = nodeIndex.get(nEl.dataset.node); if (!n) return;
    const pts = +nEl.dataset.pts || 0;
    const cost = [n.ae ? `${n.ae} AE` : "", n.te ? `${n.te} TE` : ""].filter(Boolean).join(" · ");
    showTip(skillTip({ n: n.n, i: n.i, r: n.p ? "Pasivo" : "", t: `Rango ${pts}/${n.m}`, d: n.d }, cost ? `<div class="cost">Coste por punto: ${cost}</div>` : ""), ev);
  }
});
document.addEventListener("mousemove", (ev) => { if (!tip.hidden) moveTip(ev); });
document.addEventListener("mouseout", (ev) => { if (ev.target.closest("[data-skill],[data-node]")) hideTip(); });
document.addEventListener("click", async (ev) => {
  const b = ev.target.closest("[data-copy]");
  if (!b) return;
  const text = b.dataset.copy || b.parentElement.querySelector("code").textContent;
  try { await navigator.clipboard.writeText(text); b.classList.add("ok"); const o = b.textContent; b.textContent = "¡Copiado!"; setTimeout(() => { b.textContent = o; b.classList.remove("ok"); }, 1400); } catch {}
});

// ---------- árbol de talentos ----------
const nodeIndex = new Map();
const CELL = 54, NODE = 40;
function renderTree(tree, alloc, title) {
  let maxX = 0, maxY = 0, spent = 0;
  for (const n of tree.nodes) { nodeIndex.set(n.id, n); maxX = Math.max(maxX, n.x); maxY = Math.max(maxY, n.y); spent += alloc.get(n.id) || 0; }
  const W = (maxX + 1) * CELL, H = (maxY + 1) * CELL;
  const pos = (n) => [n.x * CELL + CELL / 2, n.y * CELL + CELL / 2];
  const byId = new Map(tree.nodes.map((n) => [n.id, n]));
  let lines = "";
  for (const n of tree.nodes) for (const d of n.dep) {
    const p = byId.get(d); if (!p) continue;
    const [x1, y1] = pos(p), [x2, y2] = pos(n);
    lines += `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" class="${alloc.get(n.id) && alloc.get(d) ? "on" : ""}"/>`;
  }
  const nodes = tree.nodes.map((n) => {
    const p = alloc.get(n.id) || 0;
    const [cx, cy] = pos(n);
    return `<div class="node ${n.c ? "circ" : ""} ${p ? "on" : ""} ${p && p >= n.m ? "full" : ""}" style="left:${cx - NODE / 2}px;top:${cy - NODE / 2}px" data-node="${n.id}" data-pts="${p}">${icon(n.i)}<span class="pts">${p}/${n.m}</span></div>`;
  }).join("");
  return `<div class="tree"><h3><span>${esc(title || tree.name)}</span><b>${spent} pts</b></h3>
    <div style="overflow-x:auto"><div class="tgrid" style="width:${W}px;height:${H}px"><svg class="links" width="${W}" height="${H}">${lines}</svg>${nodes}</div></div></div>`;
}

// ---------- vistas ----------
function setNav(name) {
  document.querySelectorAll("[data-nav]").forEach((a) => a.classList.toggle("on", a.dataset.nav === name));
}
function buildCard(b) {
  const c = classOf(b.cls);
  return `<a class="card" href="#/build/${b.id}" style="--c:${c.color}">
    <div class="cls">${classIcon(c)}<span>${esc(c.name)} · ${esc(b.spec)}</span></div>
    <h3>${esc(b.title)}</h3>
    <div class="meta"><span class="pill role-${b.role}">${ROLE_ES[b.role] || esc(b.role)}</span><span class="pill type">${TYPE_ES[b.type] || esc(b.type)}</span>${b.sections.filter((s) => s !== "overview" && s !== "talents").slice(0, 3).map((s) => `<span class="pill">${SEC_ES[s] || esc(s)}</span>`).join("")}</div>
    <div class="foot2"><span class="by">por ${esc(b.author)}</span><span title="Votos netos">▲ ${b.score}</span><span title="Visitas">👁 ${fmt(b.views)}</span>${b.comments ? `<span title="Comentarios">💬 ${b.comments}</span>` : ""}</div>
  </a>`;
}
function filtered() {
  const f = state.filters, q = f.q.trim().toLowerCase();
  let list = state.index.builds.filter((b) =>
    (!f.cls || b.cls === f.cls) && (!f.role || b.role === f.role) && (!f.type || b.type === f.type) &&
    (!q || [b.title, b.author, b.spec, classOf(b.cls).name, ...b.tags].join(" ").toLowerCase().includes(q)));
  const sorters = { score: (a, b) => b.score - a.score || b.views - a.views, views: (a, b) => b.views - a.views, new: (a, b) => b.created.localeCompare(a.created), comments: (a, b) => b.comments - a.comments };
  return list.sort(sorters[f.sort]);
}
function seg(key, opts) {
  return `<div class="seg" data-filter="${key}">${opts.map(([v, l]) => `<button data-v="${v}" class="${state.filters[key] === v ? "on" : ""}">${l}</button>`).join("")}</div>`;
}
function renderHome() {
  setNav("home");
  const { classes, builds } = state.index;
  const counts = Object.fromEntries(classes.map((c) => [c.slug, builds.filter((b) => b.cls === c.slug).length]));
  const authors = new Set(builds.map((b) => b.author)).size;
  app.innerHTML = `
    <section class="hero">
      <div><h1>Builds de <em>Conquest of Azeroth</em></h1>
      <p>Archivo completo de las builds publicadas por la comunidad en CoA Build Hub: guías, rotaciones, macros y árboles de talentos interactivos para las 21 clases.</p></div>
      <div class="stats"><div class="stat"><b>${builds.length}</b><span>Builds</span></div><div class="stat"><b>${classes.length}</b><span>Clases</span></div><div class="stat"><b>${authors}</b><span>Autores</span></div></div>
    </section>
    <div class="classrail">
      <button class="cchip ${!state.filters.cls ? "on" : ""}" data-cls="">Todas <small>${builds.length}</small></button>
      ${classes.map((c) => `<button class="cchip ${state.filters.cls === c.slug ? "on" : ""}" style="--c:${c.color}" data-cls="${c.slug}"><i></i>${esc(c.name)} <small>${counts[c.slug]}</small></button>`).join("")}
    </div>
    <div class="filters">
      <span class="flabel">Rol</span>${seg("role", [["", "Todos"], ["dps", "DPS"], ["tank", "Tanque"], ["healer", "Sanador"], ["support", "Apoyo"]])}
      <span class="flabel">Contenido</span>${seg("type", [["", "Todo"], ["pve", "PvE"], ["pvp", "PvP"], ["leveling", "Nivel"], ["open_world", "Mundo"]])}
      <select id="sort" aria-label="Ordenar">
        ${[["score", "Mejor valoradas"], ["views", "Más vistas"], ["new", "Más recientes"], ["comments", "Más comentadas"]].map(([v, l]) => `<option value="${v}" ${state.filters.sort === v ? "selected" : ""}>${l}</option>`).join("")}
      </select>
      <span class="count" id="count"></span>
    </div>
    <div class="grid" id="grid"></div>`;
  const drawGrid = () => {
    const list = filtered();
    document.getElementById("grid").innerHTML = list.length ? list.map(buildCard).join("") : `<div class="empty">No hay builds con esos filtros.</div>`;
    document.getElementById("count").textContent = `${list.length} build${list.length === 1 ? "" : "s"}`;
  };
  app.querySelectorAll(".cchip").forEach((b) => b.onclick = () => { state.filters.cls = b.dataset.cls; app.querySelectorAll(".cchip").forEach((x) => x.classList.toggle("on", x === b)); drawGrid(); });
  app.querySelectorAll("[data-filter]").forEach((g) => g.onclick = (e) => {
    const btn = e.target.closest("button"); if (!btn) return;
    state.filters[g.dataset.filter] = btn.dataset.v; g.querySelectorAll("button").forEach((x) => x.classList.toggle("on", x === btn)); drawGrid();
  });
  document.getElementById("sort").onchange = (e) => { state.filters.sort = e.target.value; drawGrid(); };
  drawGrid();
}

async function renderBuild(id) {
  setNav("");
  app.innerHTML = `<div class="loading">Cargando build…</div>`;
  let b, cd;
  try { b = await loadBuild(id); cd = await loadClass(b.cls); } catch { return renderNotFound(); }
  const c = classOf(b.cls);
  const ctx = { cls: b.cls, skills: cd.skills };
  const alloc = new Map(b.allocations.map(([k, v]) => [k, v]));
  document.title = `${b.title} — ${c.name} ${b.spec} | Arden Builds`;

  // Secciones de la guía
  const parts = []; let cur = { key: "overview", body: [] };
  for (const line of b.description.replace(/\r/g, "").split("\n")) {
    const m = line.match(/^\[(\w+)\]\s*$/);
    if (m) { if (cur.body.join("").trim() || cur.key === "talents") parts.push(cur); cur = { key: m[1], body: [] }; } else cur.body.push(line);
  }
  if (cur.body.join("").trim() || cur.key === "talents") parts.push(cur);
  const hasTalentSec = parts.some((p) => p.key === "talents");
  if (!hasTalentSec && b.allocations.length) parts.splice(parts.length ? 1 : 0, 0, { key: "talents", body: [] });

  const trees = cd.trees.filter((t) => t.tabId === cd.classTabId || t.nodes.some((n) => alloc.has(n.id)) || t.tabId === b.specTab);
  trees.sort((a, b2) => (a.tabId === cd.classTabId ? -1 : b2.tabId === cd.classTabId ? 1 : 0));
  let ae = 0, te = 0;
  const picks = [];
  for (const t of cd.trees) for (const n of t.nodes) { const p = alloc.get(n.id); if (p) { ae += p * (n.ae || 0); te += p * (n.te || 0); picks.push([n, p, t.name]); } }
  const talentHTML = b.allocations.length ? `
    <div class="tlegend"><span><b>${b.points}</b> puntos asignados</span>${ae ? `<span>AE: <b>${ae}</b></span>` : ""}${te ? `<span>TE: <b>${te}</b></span>` : ""}<span>Pasa el ratón por un nodo para ver su descripción</span>
      <button class="btn" data-copy="${esc(btoa(JSON.stringify(b.allocations)))}">Copiar cadena de talentos</button></div>
    <div class="trees">${trees.map((t) => renderTree(t, alloc, t.tabId === cd.classTabId ? `${c.name} — árbol de clase` : t.name)).join("")}</div>
    <details class="allpicks"><summary>Ver lista de talentos elegidos (${picks.length})</summary><div class="picklist">${picks.map(([n, p]) => `<div data-node="${n.id}" data-pts="${p}">${icon(n.i)}<span>${esc(n.n)}</span><em>${p}/${n.m}</em></div>`).join("")}</div></details>`
    : `<p class="md">Esta build no incluye árbol de talentos.</p>`;

  const secHTML = parts.map((p, i) => `<section class="sec" id="s-${i}"><h2 class="sh">${SEC_ES[p.key] || esc(p.key)}</h2>${p.key === "talents" ? talentHTML + (p.body.join("").trim() ? `<div class="md" style="margin-top:18px">${md(p.body.join("\n"), ctx)}</div>` : "") : `<div class="md">${md(p.body.join("\n"), ctx)}</div>`}</section>`).join("");

  // Comentarios en hilo
  const kids = {}; for (const cm of b.commentList) (kids[cm.parent || "root"] ??= []).push(cm);
  const thread = (pid, depth) => (kids[pid] || []).sort((x, y) => x.date.localeCompare(y.date)).map((cm) => `<div class="cmt ${depth ? "reply" : ""}"><div class="who"><b>${esc(cm.author)}</b> · ${date(cm.date)}${cm.up ? ` · ▲ ${cm.up}` : ""}</div><div class="md">${md(cm.body, ctx)}</div>${thread(cm.id, depth + 1)}</div>`).join("");
  const comments = b.commentList.length ? `<section class="sec" id="s-comments"><h2 class="sh">Comentarios (${b.commentList.length})</h2>${thread("root", 0)}</section>` : "";

  const similar = b.similar.map((sid) => state.index.builds.find((x) => x.id === sid)).filter(Boolean);
  const more = similar.length ? `<section class="sec" id="s-similar"><h2 class="sh">Builds similares</h2><div class="grid">${similar.map(buildCard).join("")}</div></section>` : "";

  app.innerHTML = `
    <div class="crumbs"><a href="#/">Builds</a> › <a href="#/class/${c.slug}">${esc(c.name)}</a> › ${esc(b.spec)}</div>
    <div class="bhead" style="--c:${c.color}">
      ${classIcon(c)}
      <div><h1>${esc(b.title)}</h1>
        <div class="sub"><strong>${esc(c.name)} · ${esc(b.spec)}</strong><span class="pill role-${b.role}">${ROLE_ES[b.role] || esc(b.role)}</span><span class="pill type">${TYPE_ES[b.type] || esc(b.type)}</span>
        <span>por <b>${esc(b.author)}</b></span><span>${date(b.created)}${b.updated && b.updated.slice(0, 10) !== b.created.slice(0, 10) ? ` · act. ${date(b.updated)}` : ""}</span><span>Parche ${esc(b.patch)}</span><span>👁 ${fmt(b.views)}</span></div>
        ${b.tags.length ? `<div class="sub" style="margin-top:8px">${b.tags.map((t) => `<span class="pill">#${esc(t)}</span>`).join("")}</div>` : ""}
      </div>
      <div class="score"><b>▲ ${b.score}</b><span>${b.up} a favor · ${b.down} en contra</span></div>
    </div>
    <div class="layout">
      <nav class="toc">${parts.map((p, i) => `<a href="#s-${i}" data-jump>${SEC_ES[p.key] || esc(p.key)}</a>`).join("")}${comments || more ? '<div class="tsep"></div>' : ""}${comments ? '<a href="#s-comments" data-jump>Comentarios</a>' : ""}${more ? '<a href="#s-similar" data-jump>Similares</a>' : ""}</nav>
      <div>${secHTML}${comments}${more}</div>
    </div>`;
  app.querySelectorAll("[data-jump]").forEach((a) => a.onclick = (e) => { e.preventDefault(); document.querySelector(a.getAttribute("href"))?.scrollIntoView({ behavior: "smooth" }); });
  scrollTo(0, 0);
}

function renderClasses() {
  setNav("classes");
  document.title = "Clases | Arden Builds";
  const { classes, builds } = state.index;
  app.innerHTML = `<section class="hero"><div><h1>Las <em>21 clases</em></h1><p>Explora los árboles de talentos completos de cada clase y sus builds publicadas.</p></div></section>
    <div class="cgrid">${classes.map((c) => `<a class="ccard" href="#/class/${c.slug}" style="--c:${c.color}">${classIcon(c)}<div><h3>${esc(c.name)}</h3><p>${c.specs.map((s) => esc(s.name)).join(" · ")}</p><p>${builds.filter((b) => b.cls === c.slug).length} builds</p></div></a>`).join("")}</div>`;
}

async function renderClass(slug, tab) {
  setNav("classes");
  const c = classOf(slug); if (!c) return renderNotFound();
  app.innerHTML = `<div class="loading">Cargando ${esc(c.name)}…</div>`;
  const cd = await loadClass(slug);
  document.title = `${c.name} | Arden Builds`;
  const builds = state.index.builds.filter((b) => b.cls === slug);
  const specTrees = cd.trees.filter((t) => t.tabId !== cd.classTabId);
  const classTree = cd.trees.find((t) => t.tabId === cd.classTabId);
  const sel = specTrees.find((t) => String(t.tabId) === String(tab)) || specTrees[0];
  const empty = new Map();
  app.innerHTML = `
    <div class="crumbs"><a href="#/classes">Clases</a> › ${esc(c.name)}</div>
    <div class="bhead" style="--c:${c.color}">${classIcon(c)}<div><h1 class="display">${esc(c.name)}</h1><div class="sub">${c.specs.map((s) => `<span>${esc(s.name)}</span>`).join("")}<span>${cd.trees.reduce((a, t) => a + t.nodes.length, 0)} nodos de talento</span></div></div><div class="score"><b>${builds.length}</b><span>builds</span></div></div>
    <section class="sec"><h2 class="sh">Builds</h2><div class="grid">${builds.map(buildCard).join("") || '<div class="empty">Sin builds.</div>'}</div></section>
    <section class="sec"><h2 class="sh">Árboles de talentos</h2>
      <div class="spectabs seg">${specTrees.map((t) => `<button data-tab="${t.tabId}" class="${t === sel ? "on" : ""}">${esc(t.name)}</button>`).join("")}</div>
      <div class="trees explore">${classTree ? renderTree(classTree, empty, `${c.name} — árbol de clase`) : ""}${sel ? renderTree(sel, empty) : ""}</div>
    </section>`;
  app.querySelectorAll("[data-tab]").forEach((b) => b.onclick = () => { location.hash = `#/class/${slug}/${b.dataset.tab}`; });
}

function renderAbout() {
  setNav("about");
  document.title = "Acerca de | Arden Builds";
  app.innerHTML = `<div class="about">
    <section class="hero"><div><h1>Acerca de <em>Arden Builds</em></h1></div></section>
    <section class="sec md"><h2 class="sh">Qué es</h2>
      <p>Arden Builds es un archivo navegable de las builds que la comunidad publicó en <strong>CoA Build Hub</strong> (coabuildhub.com) para <strong>Conquest of Azeroth</strong>, la expansión sin clases de Project Ascension.</p>
      <p>CoA Build Hub dejó de funcionar y Project Ascension cerró sus reinos de WoW el 4-5 de septiembre de 2026 tras un acuerdo con Blizzard. Esta web conserva las guías como referencia histórica.</p></section>
    <section class="sec md"><h2 class="sh">De dónde salen los datos</h2>
      <ul><li>Captura pública de coabuildhub.com del <strong>31 de julio de 2026</strong>, publicada en el repositorio <a href="https://github.com/f3rr311/CoA-Databank" target="_blank" rel="noopener">f3rr311/CoA-Databank</a>.</li>
      <li>Incluye ${state.index.builds.length} builds, ${state.index.classes.length} clases con sus árboles de talentos completos y la base de habilidades (descripciones de db.ascension.gg).</li>
      <li>Solo se usan los datos de las builds, talentos, habilidades e iconos; no se incluye ningún archivo extraído del cliente del juego.</li></ul></section>
    <section class="sec md"><h2 class="sh">Créditos</h2>
      <p>Cada guía pertenece a su autor, indicado en la propia build. Proyecto sin ánimo de lucro, no afiliado a Project Ascension, CoA Build Hub ni Blizzard Entertainment. World of Warcraft y sus iconos son marcas de Blizzard Entertainment.</p></section>
  </div>`;
}
function renderNotFound() {
  app.innerHTML = `<div class="empty"><h2>No encontrado</h2><p><a href="#/">Volver a las builds</a></p></div>`;
}

// ---------- router ----------
async function route() {
  hideTip();
  const h = location.hash.replace(/^#\/?/, "");
  const [a, b, c] = h.split("/");
  if (h.startsWith("s-")) return; // anclas internas
  if (a === "build" && b) return renderBuild(b);
  if (a === "class" && b) return renderClass(b, c);
  if (a === "classes") return renderClasses();
  if (a === "about") return renderAbout();
  document.title = "Arden Builds — Archivo de builds de Conquest of Azeroth";
  renderHome();
}
let qTimer;
qInput.addEventListener("input", () => {
  clearTimeout(qTimer);
  qTimer = setTimeout(() => {
    state.filters.q = qInput.value;
    if (location.hash && location.hash !== "#/") location.hash = "#/"; else renderHome();
  }, 150);
});
window.addEventListener("hashchange", route);
(async () => {
  try { state.index = await getJSON("data/index.json"); }
  catch (e) { app.innerHTML = `<div class="empty">No se pudieron cargar los datos (${esc(e.message)}).</div>`; return; }
  route();
})();

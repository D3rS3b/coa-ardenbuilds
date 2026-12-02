// Genera los datos estáticos de la web a partir del archivo CoA-Databank.
// Uso: node scripts/build-data.mjs <ruta-a-CoA-Databank/coabuildhub> [--fetch-icons]
//
// Iconos: primero se buscan en el sprite original de coabuildhub. Los que no están
// se sirven como archivos sueltos en assets/icons/. Con --fetch-icons, los que faltan
// se descargan del CDN público de iconos de WoW (wow.zamimg.com). Los iconos propios
// de Ascension que no existen en ningún sitio quedan con un icono genérico.
import fs from "node:fs";
import path from "node:path";

const SRC = process.argv[2];
const FETCH = process.argv.includes("--fetch-icons");
if (!SRC || !fs.existsSync(path.join(SRC, "classes.json"))) {
  console.error("Uso: node scripts/build-data.mjs <CoA-Databank/coabuildhub> [--fetch-icons]");
  process.exit(1);
}
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "..");
const ICON_DIR = path.join(OUT, "assets/icons");
const read = (p) => JSON.parse(fs.readFileSync(path.join(SRC, p), "utf8"));
const write = (p, data) => {
  const full = path.join(OUT, p);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, JSON.stringify(data));
};
const stripHtml = (s) => (s || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();
const norm = (n) => String(n || "").toLowerCase().replace(/[^a-z0-9_-]/g, "_");

// ---------- Sprite de iconos ----------
fs.mkdirSync(ICON_DIR, { recursive: true });
fs.copyFileSync(path.join(SRC, "assets/coa-builder-icon.webp"), path.join(OUT, "assets/coa-builder-icon.webp"));
// Los selectores originales son ".nombre_icono" (o "._5_x" si empieza por dígito);
// se prefijan como ".ci-nombre_icono" para evitar choques con otras clases.
const sprite = new Set();
const css = fs.readFileSync(path.join(SRC, "assets/coa-icons.css"), "utf8")
  .replace(/url\(["']?\/assets\/coa-builder-icon\.webp["']?\)/g, 'url("coa-builder-icon.webp")')
  .replace(/\.((?:\\.|[^{}\s])+)\{background-position/g, (m, sel) => {
    const s = /^_\d/.test(sel) ? sel.slice(1) : sel;
    sprite.add(s.replace(/\\(.)/g, "$1"));
    return `.ci-${s}{background-position`;
  });
fs.writeFileSync(path.join(OUT, "assets/coa-icons.css"), css);

// ---------- Resolución de iconos ----------
function spriteName(name) {
  const n = norm(name);
  const base = n.replace(/^_+/, "");
  const cands = [n, base, n + "_border", base + "_border", n.replace(/_border$/, ""), base.replace(/_border$/, ""), n.replace(/\.$/, ""), n.replace(/_+$/, "")];
  return cands.find((c) => c && sprite.has(c));
}
async function download(name) {
  const file = path.join(ICON_DIR, norm(name) + ".jpg");
  if (fs.existsSync(file)) return true;
  if (!FETCH) return false;
  const url = `https://wow.zamimg.com/images/wow/icons/large/${encodeURIComponent(name.toLowerCase())}.jpg`;
  for (let t = 0; t < 3; t++) {
    try {
      const r = await fetch(url);
      if (r.status === 404) return false;
      if (r.ok) { fs.writeFileSync(file, Buffer.from(await r.arrayBuffer())); return true; }
    } catch {}
  }
  return false;
}
const classes = read("classes.json");
const classById = Object.fromEntries(classes.map((c) => [c.id, c]));
const allIcons = new Set(["inv_misc_questionmark"]);
const talentsBy = {}, skillsBy = {};
for (const c of classes) {
  talentsBy[c.slug] = read(`talents/${c.slug}.json`);
  skillsBy[c.slug] = read(`skills/${c.slug}.json`).skills || [];
  for (const tr of talentsBy[c.slug].trees) for (const n of tr.nodes) n.icon && allIcons.add(n.icon);
  for (const s of skillsBy[c.slug]) s.icon && allIcons.add(s.icon);
}
const resolved = new Map(); // nombre original -> "nombre_sprite" | "@archivo" | ""
const pending = [];
for (const name of allIcons) {
  const s = spriteName(name);
  if (s) resolved.set(name, s); else pending.push(name);
}
let k = 0;
await Promise.all(Array.from({ length: 12 }, async () => {
  while (k < pending.length) {
    const name = pending[k++];
    resolved.set(name, (await download(name)) ? "@" + norm(name) : "");
  }
}));
const ic = (name) => (name ? resolved.get(name) ?? "" : "");
const stats = { sprite: 0, file: 0, none: 0 };
for (const v of resolved.values()) stats[v === "" ? "none" : v.startsWith("@") ? "file" : "sprite"]++;

// ---------- Clases: árboles de talentos + habilidades ----------
for (const c of classes) {
  const t = talentsBy[c.slug];
  const trees = t.trees.map((tr) => ({
    tabId: tr.tabId,
    name: tr.name,
    nodes: tr.nodes.map((n) => ({
      id: n.id, n: n.name, x: n.x, y: n.y, m: n.maxPoints, i: ic(n.icon), s: n.spellId,
      d: n.description, te: n.teCost, ae: n.aeCost, p: n.isPassive ? 1 : 0,
      c: n.nodeType === "SpendCircle" ? 1 : 0, dep: n.dependencies || [],
    })),
  }));
  const skills = {};
  for (const s of skillsBy[c.slug]) {
    skills[s.id] = { n: s.name, i: ic(s.icon), r: s.rank || "", t: s.type || "", d: s.description || stripHtml(s.tooltip) };
  }
  for (const tr of trees) for (const n of tr.nodes) if (n.s && !skills[n.s]) skills[n.s] = { n: n.n, i: n.i, r: n.p ? "Passive" : "", t: "Talent", d: n.d };
  write(`data/classes/${c.slug}.json`, { classTabId: t.classTabId, trees, skills });
}

// ---------- Builds ----------
const index = [];
for (const c of classes) {
  const dir = path.join(SRC, "builds", c.slug);
  if (!fs.existsSync(dir)) continue;
  for (const f of fs.readdirSync(dir).filter((f) => f.endsWith(".json"))) {
    const raw = JSON.parse(fs.readFileSync(path.join(dir, f), "utf8"));
    const b = raw.build;
    if (b.hidden || b.status !== "published") continue;
    const spec = classById[b.class_id]?.specs.find((s) => s.id === b.spec_id);
    const meta = {
      id: b.id, title: b.title, cls: c.slug, spec: spec?.name || raw.spec || "", specTab: spec?.tabId ?? null,
      role: b.role, type: b.content_type, tags: b.tags || [], patch: b.patch_version,
      up: b.upvotes, down: b.downvotes, score: b.net_score, views: b.view_count,
      comments: (raw.comments || []).filter((x) => !x.hidden).length,
      created: b.created_at, updated: b.updated_at, author: b.author?.username || "Anónimo",
      sections: [...new Set([...(b.description || "").matchAll(/^\[(\w+)\]\s*$/gm)].map((m) => m[1]))],
      points: (raw.allocations || []).reduce((a, x) => a + x[1], 0),
    };
    index.push(meta);
    write(`data/builds/${b.id}.json`, {
      ...meta,
      description: b.description || "",
      allocations: raw.allocations || [],
      similar: (raw.similar || []).map((s) => s.id),
      commentList: (raw.comments || []).filter((x) => !x.hidden).map((x) => ({
        id: x.id, parent: x.parent_id, body: x.body, author: x.author?.username || "Anónimo", date: x.created_at, up: x.upvotes,
      })),
    });
  }
}
index.sort((a, b) => b.score - a.score || b.views - a.views);
write("data/index.json", {
  scrapedAt: "2026-07-31",
  classes: classes.map((c) => ({ id: c.id, name: c.name, slug: c.slug, color: c.color, specs: c.specs, classTabId: c.classTabId })),
  builds: index,
});

console.log(`Iconos: ${sprite.size} en el sprite · usados: ${stats.sprite} del sprite, ${stats.file} como archivo, ${stats.none} sin icono`);
console.log(`OK: ${classes.length} clases, ${index.length} builds`);

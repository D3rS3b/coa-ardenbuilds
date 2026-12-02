// Genera los datos estáticos de la web a partir del archivo CoA-Databank.
// Uso: node scripts/build-data.mjs <ruta-a-CoA-Databank/coabuildhub>
import fs from "node:fs";
import path from "node:path";

const SRC = process.argv[2];
if (!SRC || !fs.existsSync(path.join(SRC, "classes.json"))) {
  console.error("Uso: node scripts/build-data.mjs <CoA-Databank/coabuildhub>");
  process.exit(1);
}
const OUT = path.resolve(path.dirname(new URL(import.meta.url).pathname.replace(/^\/([A-Z]:)/, "$1")), "..");
const read = (p) => JSON.parse(fs.readFileSync(path.join(SRC, p), "utf8"));
const write = (p, data) => {
  const full = path.join(OUT, p);
  fs.mkdirSync(path.dirname(full), { recursive: true });
  fs.writeFileSync(full, JSON.stringify(data));
};
const stripHtml = (s) => (s || "").replace(/<br\s*\/?>/gi, "\n").replace(/<[^>]+>/g, "").replace(/&nbsp;/g, " ").replace(/&amp;/g, "&").trim();

const classes = read("classes.json");
const classById = Object.fromEntries(classes.map((c) => [c.id, c]));

// Clases: árboles de talentos + habilidades
for (const c of classes) {
  const t = read(`talents/${c.slug}.json`);
  const trees = t.trees.map((tr) => ({
    tabId: tr.tabId,
    name: tr.name,
    nodes: tr.nodes.map((n) => ({
      id: n.id, n: n.name, x: n.x, y: n.y, m: n.maxPoints, i: n.icon, s: n.spellId,
      d: n.description, te: n.teCost, ae: n.aeCost, p: n.isPassive ? 1 : 0,
      c: n.nodeType === "SpendCircle" ? 1 : 0, dep: n.dependencies || [],
    })),
  }));
  const skillsRaw = read(`skills/${c.slug}.json`).skills || [];
  const skills = {};
  for (const s of skillsRaw) {
    skills[s.id] = { n: s.name, i: s.icon, r: s.rank || "", t: s.type || "", d: s.description || stripHtml(s.tooltip) };
  }
  for (const tr of trees) for (const n of tr.nodes) if (n.s && !skills[n.s]) skills[n.s] = { n: n.n, i: n.i, r: n.p ? "Passive" : "", t: "Talent", d: n.d };
  write(`data/classes/${c.slug}.json`, { classTabId: t.classTabId, trees, skills });
}

// Builds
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

// Iconos: copiar sprite y reescribir la ruta a relativa
fs.mkdirSync(path.join(OUT, "assets"), { recursive: true });
fs.copyFileSync(path.join(SRC, "assets/coa-builder-icon.webp"), path.join(OUT, "assets/coa-builder-icon.webp"));
// Los selectores originales son ".nombre_icono" (o "._5_x" si empieza por dígito);
// se prefijan como ".ci-nombre_icono" para evitar choques con otras clases.
let iconCount = 0;
const css = fs.readFileSync(path.join(SRC, "assets/coa-icons.css"), "utf8")
  .replace(/url\(["']?\/assets\/coa-builder-icon\.webp["']?\)/g, 'url("coa-builder-icon.webp")')
  .replace(/\.((?:\\.|[^{}\s])+)\{background-position/g, (m, sel) => {
    iconCount++;
    return `.ci-${/^_\d/.test(sel) ? sel.slice(1) : sel}{background-position`;
  });
fs.writeFileSync(path.join(OUT, "assets/coa-icons.css"), css);
console.log(`Iconos: ${iconCount}`);

console.log(`OK: ${classes.length} clases, ${index.length} builds`);

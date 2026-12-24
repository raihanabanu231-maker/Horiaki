// Fills the client's own CoA/CoC files. Only yellow-highlighted text is changed.
const router = require("express").Router();
const fs = require("fs");
const path = require("path");
const JSZip = require("jszip");

const { renderTemplatePreview } = require("../templateRenderer");

const DIR = path.join(__dirname, "../templates");
const dec = (s) => s.replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&quot;/g, '"').replace(/&amp;/g, "&");
const enc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
const all = (xml, re) => [...(xml || "").matchAll(re)];
const textOf = (xml, tag) => all(xml, new RegExp(`<${tag}(?: [^>]*)?>([^<]*)</${tag}>`, "g")).map((m) => dec(m[1])).join("");

// Each parser returns { fields: [{id,label,old}], write(values) }
function docx(xml) {
  const fields = [], edits = [];
  let context = "";
  for (const t of all(xml, /<w:tr[ >]|<w:p(?: [^>]*)?(?<!\/)>[\s\S]*?<\/w:p>/g)) {
    if (t[0].startsWith("<w:tr")) { context = ""; continue; }
    let group = null;
    for (const r of all(t[0], /<w:r(?: [^>]*)?>[\s\S]*?<\/w:r>/g)) {
      const text = textOf(r[0], "w:t");
      if (!text) continue;
      const yellow = /<w:highlight w:val="yellow"|w:fill="FFFF00"/.test(r[0]);
      if (!yellow) { group = null; context += text + " "; continue; }
      if (!group) {
        group = { id: `f${fields.length}`, label: context.trim().slice(-45), old: "", runs: [] };
        fields.push(group);
      }
      group.old += text;
      group.runs.push({ at: t.index + r.index, xml: r[0] });
    }
  }
  const write = (values) => {
    for (const f of fields)
      f.runs.forEach((run, i) => {
        let first = i === 0;
        const next = run.xml.replace(/<w:t(?: [^>]*)?>[^<]*<\/w:t>/g, () => {
          const v = first ? enc(values[f.id]) : "";
          first = false;
          return `<w:t xml:space="preserve">${v}</w:t>`;
        });
        edits.push({ ...run, next });
      });
    return edits.sort((a, b) => b.at - a.at)
      .reduce((out, e) => out.slice(0, e.at) + e.next + out.slice(e.at + e.xml.length), xml);
  };
  return { fields, write };
}

function xlsx(xml, styles, shared) {
  const strings = all(shared, /<si>[\s\S]*?<\/si>/g).map((m) => textOf(m[0], "t"));
  const fills = all(styles.match(/<fills[\s\S]*?<\/fills>/)[0], /<fill>[\s\S]*?<\/fill>|<fill\/>/g)
    .map((m) => /fgColor rgb="FFFFFF00"/.test(m[0]));
  const xfs = all(styles.match(/<cellXfs[\s\S]*?<\/cellXfs>/)[0], /<xf [^>]*>/g).map((m) => ({
    yellow: fills[+(m[0].match(/fillId="(\d+)"/) || [0, 0])[1]],
    percent: /numFmtId="(9|10)"/.test(m[0]),
  }));
  const fields = [];
  let row = "", label = "";
  for (const c of all(xml, /<c r="([A-Z]+)(\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const [whole, col, r, attrs, body = ""] = c;
    if (r !== row) { row = r; label = ""; }
    const xf = xfs[+(attrs.match(/s="(\d+)"/) || [0, 0])[1]] || {};
    let value = /t="s"/.test(attrs) ? strings[+textOf(body, "v")] : textOf(body, body.includes("<is>") ? "t" : "v");
    if (xf.percent && value) value = String(+(value * 100).toFixed(4));
    if (xf.yellow && value) fields.push({ id: col + r, label: label || col + r, old: value, percent: xf.percent, at: c.index, whole, attrs });
    else if (value) label = value.slice(0, 60);
  }
  const write = (values) =>
    [...fields].reverse().reduce((out, f) => {
      const s = f.attrs.replace(/ t="\w+"/, "");
      const v = String(values[f.id]).trim();
      const n = Number(f.percent ? v.replace("%", "") : v);
      const numeric = /^-?\d+(\.\d+)?%?$/.test(v) && !/^0\d/.test(v);
      const cell = numeric
        ? `<c r="${f.id}"${s}><v>${f.percent ? n / 100 : n}</v></c>`
        : `<c r="${f.id}"${s} t="inlineStr"><is><t>${enc(v)}</t></is></c>`;
      return out.slice(0, f.at) + cell + out.slice(f.at + f.whole.length);
    }, xml);
  return { fields, write };
}

async function open(name) {
  if (!fs.readdirSync(DIR).includes(name)) throw new Error("Unknown template");
  const zip = await JSZip.loadAsync(fs.readFileSync(path.join(DIR, name)));
  const read = (p) => (zip.file(p) ? zip.file(p).async("string") : "");
  const main = name.endsWith(".docx") ? "word/document.xml" : "xl/worksheets/sheet1.xml";
  const xml = await read(main);
  const doc = name.endsWith(".docx")
    ? docx(xml)
    : xlsx(xml, await read("xl/styles.xml"), await read("xl/sharedStrings.xml"));
  return { zip, main, ...doc };
}

router.get("/", (req, res) => res.json(fs.readdirSync(DIR).sort()));

router.get("/:name/preview", async (req, res) => {
  try {
    if (!fs.readdirSync(DIR).includes(req.params.name)) throw new Error("Unknown template");
    res.json(await renderTemplatePreview(path.join(DIR, req.params.name)));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.get("/:name", async (req, res) => {
  try {
    const { fields } = await open(req.params.name);
    res.json(fields.map(({ id, label, old }) => ({ id, label, old })));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

router.post("/:name", async (req, res) => {
  try {
    const { zip, main, fields, write } = await open(req.params.name);
    const values = req.body.values || {};
    // Every yellow field is required, so an old order's data can't slip through.
    if (fields.some((f) => !String(values[f.id] || "").trim()))
      return res.status(400).json({ error: "Fill every field" });
    zip.file(main, write(values));
    res.attachment(req.params.name).send(await zip.generateAsync({ type: "nodebuffer", compression: "DEFLATE" }));
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

module.exports = router;

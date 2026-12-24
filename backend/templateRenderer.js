const fs = require("fs");
const path = require("path");
const JSZip = require("jszip");

const dec = (s) =>
  String(s || "")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&quot;/g, '"')
    .replace(/&apos;/g, "'")
    .replace(/&amp;/g, "&");

const enc = (s) =>
  String(s ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");

const all = (xml, re) => [...(xml || "").matchAll(re)];
const textOf = (xml, tag) =>
  all(xml, new RegExp(`<${tag}(?: [^>]*)?>([^<]*)</${tag}>`, "g"))
    .map((m) => dec(m[1]))
    .join("");

const MIME = { png: "image/png", jpg: "image/jpeg", jpeg: "image/jpeg", gif: "image/gif", webp: "image/webp" };

async function loadMediaMap(zip, relsPath, basePrefix) {
  const relsXml = zip.file(relsPath) ? await zip.file(relsPath).async("string") : "";
  const map = {};
  for (const m of all(relsXml, /<Relationship [^>]*Id="([^"]+)"[^>]*Target="([^"]+)"/g)) {
    const [, id, target] = m;
    const clean = target.replace(/^\/+/, "").replace(/^\.\.\//, basePrefix);
    const full = zip.file(clean) ? clean : path.posix.join(path.posix.dirname(path.posix.dirname(relsPath)), target).replace(/^\.\.\//, "");
    const file = zip.file(full) || zip.file(clean);
    if (!file) continue;
    const ext = path.extname(full || clean).slice(1).toLowerCase();
    if (!MIME[ext]) continue;
    const b64 = await file.async("base64");
    map[id] = `data:${MIME[ext]};base64,${b64}`;
  }
  return map;
}

function colToNum(col) {
  let n = 0;
  for (const ch of col) n = n * 26 + (ch.charCodeAt(0) - 64);
  return n;
}

function numToCol(n) {
  let s = "";
  while (n > 0) {
    const r = (n - 1) % 26;
    s = String.fromCharCode(65 + r) + s;
    n = Math.floor((n - 1) / 26);
  }
  return s;
}

function excelSerialToDate(serial) {
  const n = Number(serial);
  if (!Number.isFinite(n) || n < 20000 || n > 80000) return null;
  const dt = new Date(Math.round((n - 25569) * 86400 * 1000));
  const d = String(dt.getUTCDate()).padStart(2, "0");
  const m = String(dt.getUTCMonth() + 1).padStart(2, "0");
  const y = dt.getUTCFullYear();
  return `${d}.${m}.${y}`;
}

async function renderXlsx(zip) {
  const read = (p) => (zip.file(p) ? zip.file(p).async("string") : "");
  const xml = await read("xl/worksheets/sheet1.xml");
  const styles = await read("xl/styles.xml");
  const shared = await read("xl/sharedStrings.xml");

  const strings = all(shared, /<si>[\s\S]*?<\/si>/g).map((m) => textOf(m[0], "t"));
  const fills = all(styles.match(/<fills[\s\S]*?<\/fills>/)?.[0] || "", /<fill>[\s\S]*?<\/fill>|<fill\/>/g).map(
    (m) => /fgColor rgb="FFFFFF00"/.test(m[0])
  );
  const fonts = all(styles.match(/<fonts[\s\S]*?<\/fonts>/)?.[0] || "", /<font>[\s\S]*?<\/font>/g).map((m) => ({
    bold: /<b\b/.test(m[0]),
  }));
  const xfs = all(styles.match(/<cellXfs[\s\S]*?<\/cellXfs>/)?.[0] || "", /<xf [^>]*>/g).map((m) => {
    const numFmtId = +(m[0].match(/numFmtId="(\d+)"/) || [0, 0])[1];
    return {
      yellow: fills[+(m[0].match(/fillId="(\d+)"/) || [0, 0])[1]] || false,
      bold: fonts[+(m[0].match(/fontId="(\d+)"/) || [0, 0])[1]]?.bold || false,
      percent: numFmtId === 9 || numFmtId === 10,
      dateFmt: numFmtId === 14 || numFmtId === 164 || numFmtId === 165,
    };
  });

  // Drawings / images
  const media = await loadMediaMap(zip, "xl/drawings/_rels/drawing1.xml.rels", "xl/");
  const drawingXml = await read("xl/drawings/drawing1.xml");
  const cellImages = {};
  for (const anc of all(drawingXml, /<xdr:twoCellAnchor[\s\S]*?<\/xdr:twoCellAnchor>|<xdr:oneCellAnchor[\s\S]*?<\/xdr:oneCellAnchor>/g)) {
    const col = +(anc[0].match(/<xdr:from>[\s\S]*?<xdr:col>(\d+)<\/xdr:col>/) || [0, -1])[1];
    const row = +(anc[0].match(/<xdr:from>[\s\S]*?<xdr:row>(\d+)<\/xdr:row>/) || [0, -1])[1];
    const rId = (anc[0].match(/r:embed="([^"]+)"/) || [])[1];
    if (col >= 0 && row >= 0 && rId && media[rId]) {
      const key = `${numToCol(col + 1)}${row + 1}`;
      (cellImages[key] = cellImages[key] || []).push(media[rId]);
    }
  }

  // Merges
  const merges = {};
  const skip = new Set();
  for (const m of all(xml, /<mergeCell ref="([A-Z]+)(\d+):([A-Z]+)(\d+)"/g)) {
    const [, c1, r1, c2, r2] = m;
    const x1 = colToNum(c1), y1 = +r1, x2 = colToNum(c2), y2 = +r2;
    merges[`${c1}${r1}`] = { colspan: x2 - x1 + 1, rowspan: y2 - y1 + 1 };
    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        if (x !== x1 || y !== y1) skip.add(`${numToCol(x)}${y}`);
      }
    }
  }

  const cells = {};
  let maxCol = 1, maxRow = 1;
  const fields = [];
  let lastRow = "", lastLabel = "";

  for (const c of all(xml, /<c r="([A-Z]+)(\d+)"([^>]*?)(?:\/>|>([\s\S]*?)<\/c>)/g)) {
    const [, col, r, attrs, body = ""] = c;
    const cn = colToNum(col), rn = +r;
    if (rn > maxRow) maxRow = rn;
    if (cn > maxCol) maxCol = cn;
    if (r !== lastRow) { lastRow = r; lastLabel = ""; }

    const xf = xfs[+(attrs.match(/s="(\d+)"/) || [0, 0])[1]] || {};
    let value = /t="s"/.test(attrs) ? strings[+textOf(body, "v")] : textOf(body, body.includes("<is>") ? "t" : "v");
    if (xf.percent && value) value = String(+(value * 100).toFixed(4)) + "%";
    if (xf.dateFmt && /^\d{5}$/.test(value)) value = excelSerialToDate(value) || value;

    const id = col + r;
    if (xf.yellow && value) {
      fields.push({ id, label: lastLabel || id, old: value.replace(/%$/, "") });
    } else if (value) {
      lastLabel = value.slice(0, 60);
    }
    cells[id] = { value, yellow: xf.yellow && Boolean(value), bold: xf.bold };
  }

  // Trim trailing empty columns beyond merged content
  let effectiveMaxCol = 1;
  for (let r = 1; r <= maxRow; r++) {
    for (let c = 1; c <= maxCol; c++) {
      const id = `${numToCol(c)}${r}`;
      const cell = cells[id];
      const mg = merges[id];
      if ((cell && cell.value) || cellImages[id]) {
        const endCol = mg ? c + mg.colspan - 1 : c;
        if (endCol > effectiveMaxCol) effectiveMaxCol = endCol;
      }
    }
  }

  const rowsHtml = [];
  for (let r = 1; r <= maxRow; r++) {
    const tds = [];
    for (let c = 1; c <= effectiveMaxCol; c++) {
      const id = `${numToCol(c)}${r}`;
      if (skip.has(id)) continue;
      const mg = merges[id];
      const cell = cells[id] || { value: "", yellow: false, bold: false };
      const imgs = cellImages[id] || [];
      const attrs = [
        mg?.colspan > 1 ? `colspan="${mg.colspan}"` : "",
        mg?.rowspan > 1 ? `rowspan="${mg.rowspan}"` : "",
        cell.yellow ? `class="tpl-yellow" data-field-id="${id}"` : "",
        cell.bold ? `style="font-weight:700"` : "",
      ]
        .filter(Boolean)
        .join(" ");
      const imgHtml = imgs.map((src) => `<img src="${src}" class="tpl-img" alt="" />`).join("");
      const textHtml = cell.yellow
        ? `<span class="tpl-val" data-field-id="${id}">${enc(cell.value)}</span>`
        : enc(cell.value).replace(/\n/g, "<br/>");
      tds.push(`<td ${attrs}>${imgHtml}${textHtml}</td>`);
    }
    if (tds.length) rowsHtml.push(`<tr>${tds.join("")}</tr>`);
  }

  return {
    fields,
    html: `<table class="tpl-sheet">${rowsHtml.join("")}</table>`,
  };
}

async function renderDocx(zip) {
  const read = (p) => (zip.file(p) ? zip.file(p).async("string") : "");
  const xml = await read("word/document.xml");
  const media = await loadMediaMap(zip, "word/_rels/document.xml.rels", "word/");

  const fields = [];
  let fieldContext = "";

  function renderRuns(pXml) {
    let out = "";
    let group = null;
    for (const r of all(pXml, /<w:r(?: [^>]*)?>[\s\S]*?<\/w:r>/g)) {
      const rXml = r[0];
      const blip = rXml.match(/r:embed="([^"]+)"/);
      if (blip && media[blip[1]]) {
        group = null;
        out += `<img src="${media[blip[1]]}" class="tpl-sig" alt="" />`;
        continue;
      }
      if (/<w:br\b/.test(rXml)) {
        out += "<br/>";
      }
      const text = textOf(rXml, "w:t");
      if (!text) continue;
      const yellow = /<w:highlight w:val="yellow"|w:fill="FFFF00"/.test(rXml);
      const bold = /<w:b\b/.test(rXml);
      if (yellow) {
        if (!group) {
          group = { id: `f${fields.length}`, label: fieldContext.trim().slice(-45), old: "" };
          fields.push(group);
          out += `<span class="tpl-yellow tpl-val" data-field-id="${group.id}">`;
        }
        group.old += text;
        out += enc(text);
      } else {
        if (group) {
          out += `</span>`;
          group = null;
        }
        fieldContext += text + " ";
        out += bold ? `<b>${enc(text)}</b>` : enc(text);
      }
    }
    if (group) out += `</span>`;
    return out;
  }

  function renderBlock(bodyXml) {
    const parts = [];
    let pos = 0;
    const tokenRe = /<w:tbl\b[\s\S]*?<\/w:tbl>|<w:p(?: [^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g;
    for (const m of all(bodyXml, tokenRe)) {
      if (m.index < pos) continue;
      pos = m.index + m[0].length;
      if (m[0].startsWith("<w:tbl")) {
        const rows = [];
        for (const tr of all(m[0], /<w:tr\b[\s\S]*?<\/w:tr>/g)) {
          fieldContext = "";
          const cells = [];
          for (const tc of all(tr[0], /<w:tc\b[\s\S]*?<\/w:tc>/g)) {
            const span = +(tc[0].match(/<w:gridSpan w:val="(\d+)"/) || [0, 1])[1];
            const ps = all(tc[0], /<w:p(?: [^>]*)?(?:\/>|>[\s\S]*?<\/w:p>)/g)
              .map((pm) => renderRuns(pm[0]))
              .filter(Boolean)
              .join("<br/>");
            cells.push(`<td${span > 1 ? ` colspan="${span}"` : ""}>${ps}</td>`);
          }
          rows.push(`<tr>${cells.join("")}</tr>`);
        }
        parts.push(`<table class="tpl-doc-table">${rows.join("")}</tr>`.replace(/<\/tr><\/tr>$/, "</tr>") + `</table>`);
      } else {
        const html = renderRuns(m[0]);
        if (html.trim()) parts.push(`<p class="tpl-p">${html}</p>`);
      }
    }
    return parts.join("");
  }

  const body = (xml.match(/<w:body>([\s\S]*)<\/w:body>/) || ["", xml])[1];
  const html = `<div class="tpl-doc">${renderBlock(body)}</div>`;
  return { fields, html };
}

async function renderTemplatePreview(filePath) {
  const zip = await JSZip.loadAsync(fs.readFileSync(filePath));
  return filePath.endsWith(".docx") ? renderDocx(zip) : renderXlsx(zip);
}

module.exports = { renderTemplatePreview };

import React, { useEffect, useState } from "react";
import JsBarcode from "jsbarcode";
import QRCode from "qrcode";
import { displayValueFor, FIELDS } from "../fields";

const FROM = "HORIAKI INDIA PVT LTD\nA21/20, MEPZ-SEZ, GST Road, National Highway-45\nTambaram, Chennai-600045, India";
const esc = (v) => String(v || "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

function bar(value) {
  if (!value) return "-";
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  JsBarcode(svg, String(value), { format: "CODE128", width: 1.4, height: 30, fontSize: 13, margin: 0 });
  return svg.outerHTML;
}

// 110 pieces at 25 per pack gives 25, 25, 25, 25, 10
function packs(total, size) {
  const out = [];
  for (let left = total; left > 0 && size > 0; left -= size) out.push(Math.min(size, left));
  return out;
}

function isFFKMProduct(form) {
  return (
    /FFKM/i.test(form.standard || "") ||
    /FFKM/i.test(form.material_desc || "") ||
    ["HRT75BL-S", "HK0162", "HK0163"].includes(form.compound_code)
  );
}

function summarizePacks(list, size, total) {
  if (!list.length) return "enter a quantity";
  const allSame = list.every((n) => n === list[0]);
  if (allSame) return `${list.length} label(s) — ${list[0]} pc${list[0] > 1 ? "s" : ""} each (total ${total})`;
  return `${list.length} label(s) — ${list.length - 1} × ${size} + 1 × ${list[list.length - 1]} (total ${total})`;
}

function print(width, height, pages) {
  const win = window.open("", "_blank");
  if (!win) return alert("Please allow pop-ups to print.");
  win.document.write(`<style>@page{size:${width}mm ${height}mm;margin:0}*{box-sizing:border-box}
    body{margin:0;font-family:Arial,sans-serif}.pg{width:${width}mm;height:${height}mm;padding:2mm;overflow:hidden;break-after:page}
    table{width:100%;border-collapse:collapse;font-size:9pt}td{border:1px solid #000;padding:1mm;vertical-align:top;white-space:pre-line}
    .g{display:flex;flex-wrap:wrap;text-align:center;font-size:7pt}.g div{border-bottom:1px solid #000;padding:.6mm}
    svg{max-width:100%;height:auto}</style>${pages.map((p) => `<div class="pg">${p}</div>`).join("")}`);
  win.document.close();
  win.focus();
  win.print();
}

export default function LabelPrint({ form, ready }) {
  const [box, setBox] = useState({ to: "", po_date: "", invoice_no: "", invoice_date: "", ship: "", carton: "01 of 01" });
  const ffkm = isFFKMProduct(form);
  const [size, setSize] = useState(ffkm ? "1" : "25");

  // Auto-switch pack size: FFKM = 1 pc per label (single), FKM = 25 pcs per label (batch pack)
  useEffect(() => {
    setSize(ffkm ? "1" : "25");
  }, [ffkm, form.compound_code, form.standard]);

  const total = parseInt(form.quantity, 10) || 0;
  const list = packs(total, Number(size));

  const printBox = () => {
    const rows = [["From", FROM], ["Invoice Address / To", box.to], ["BH PO No", form.po], ["PO Date", box.po_date],
      ["Invoice No", box.invoice_no], ["Invoice Date", box.invoice_date], ["Ship Date & Time", box.ship.replace("T", " ")],
      ["Packing Date", new Date().toLocaleString("en-GB")], ["Material No", form.material_no], ["Quantity", form.quantity],
      ["Compound Code", form.compound_code], ["Standard / Rev", `${form.standard || ""} ${form.revision || ""}`],
      ["Country of Origin", form.origin], ["Carton", box.carton]];
    print(100, 100, [`<table>${rows.map(([k, v]) => `<tr><td><b>${k}</b></td><td>${esc(v)}</td></tr>`).join("")}</table>`]);
  };

  const printSmall = async () => {
    const qr = await QRCode.toString(String(form.material_no || "-"), { type: "svg", margin: 0 });
    const page = `<div style="display:flex;gap:2mm;align-items:center;font-size:8pt">
      <div style="width:19mm">${qr}</div><div>Part No<br><b>${esc(form.material_no)}</b><br>Batch<br><b>${esc(form.batch_no)}</b></div></div>`;
    print(50, 25, list.map(() => page));
  };

  const printPacks = () => {
    const bps = String(form.standard).startsWith("BPS");
    const ids = bps
      ? ["po", "material_no", "line_no", "material_desc", "compound_code", "standard", "quantity", "batch_no", "cure_date", "expiry_date"]
      : FIELDS.map((f) => f.id);
    print(100, 75, list.map((qty, idx) => {
      const cells = ids.map((id) => {
        const field = FIELDS.find((f) => f.id === id);
        const value = id === "quantity" ? String(qty) : displayValueFor(field, form[id]);
        const wide = ["material_desc", "standard", "size"].includes(id) ? "50%" : "25%";
        return `<div style="flex:1 0 ${wide}">${field.label.replace(/^\d+\. /, "")}<br>${bar(value)}</div>`;
      });
      return `<div style="text-align:center;font-size:8.5pt"><b>${esc(form.company)}</b> (${idx + 1}/${list.length})<br>Manufacturer: ${esc(form.manufacturer)}</div>
        <div class="g">${cells.join("")}</div>`;
    }));
  };

  const input = (key, label, type = "text") => (
    <label>{label}<input type={type} value={box[key]} onChange={(e) => setBox({ ...box, [key]: e.target.value })} /></label>
  );

  return (
    <div className="card printbox">
      <h2>Print Labels (3 types)</h2>
      {!ready && <p className="note">Save the batch and get admin approval to enable printing.</p>}
      <label>Invoice address (To)<textarea rows="3" value={box.to} onChange={(e) => setBox({ ...box, to: e.target.value })} /></label>
      {input("po_date", "PO date", "date")}
      {input("invoice_no", "Invoice number")}
      {input("invoice_date", "Invoice date", "date")}
      {input("ship", "Ship date and time", "datetime-local")}
      {input("carton", "Carton")}
      <button disabled={!ready} onClick={printBox}>1. Big Box Label (100 × 100 mm)</button>
      <p className="note" style={{ marginBottom: 4 }}>
        <b>{ffkm ? "FFKM Single-Piece Mode:" : "FKM Batch-Pack Mode:"}</b>{" "}
        {ffkm ? "1 piece per label (e.g. 600 qty = 600 labels)" : "25 pieces per label (e.g. 600 qty = 24 labels of 25)"}
      </p>
      <label>Pieces per label / pack<input type="number" min="1" value={size} onChange={(e) => setSize(e.target.value)} /></label>
      <p className="note">{summarizePacks(list, size, total)}</p>
      <button disabled={!ready || !list.length} onClick={printSmall}>2. Part No + QR (50 × 25 mm)</button>
      <button disabled={!ready || !list.length} onClick={printPacks}>3. Pack Barcode Labels (100 × 75 mm)</button>
    </div>
  );
}

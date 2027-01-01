const esc = (v) =>
  String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

export const DEFAULT_DELIVERY = {
  BPS: "Baker Hughes Singapore Pte\n273 Jalan Ahmad Ibrahim\nSINGAPORE 629150",
  EL07: "Baker Hughes INTEQ GmbH\nBaker-Hughes-Straße 1\n29221 CELLE\nGERMANY",
};

export function packingSlipHtml(form, box = {}, { forPrint = false } = {}) {
  const isBps = String(form.standard || "").startsWith("BPS");
  const addrLines = String(box.to || (isBps ? DEFAULT_DELIVERY.BPS : DEFAULT_DELIVERY.EL07))
    .split(/\r?\n/)
    .map((s) => s.trim())
    .filter(Boolean);

  const qtyText = form.quantity ? `${String(form.quantity).replace(/\s*NOS$/i, "").trim()} NOS` : "-";
  const invText = [box.invoice_no, box.invoice_date].filter(Boolean).join(" / ") || "-";
  const addrHtml = addrLines.map((l) => `<div>${esc(l)}</div>`).join("");

  const css = `
    @page { size: 100mm 100mm; margin: 3mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: ${forPrint ? "0" : "16px"}; background: #fff; color: #111; }
    .ps-wrap { max-width: 520px; margin: 0 auto; border: 2px solid #111; }
    table { width: 100%; border-collapse: collapse; font-size: 12px; }
    td { border: 1px solid #222; padding: 7px 9px; vertical-align: middle; }
    .ps-addr { text-align: center; font-weight: 700; font-size: 14px; line-height: 1.45; padding: 10px; background: #f8fafc; }
    .ps-k { font-weight: 700; width: 24%; background: #f1f5f9; }
    .ps-v { width: 26%; font-weight: 600; }
    .ps-k-wide { font-weight: 700; width: 35%; background: #f1f5f9; }
    .ps-v-wide { width: 65%; font-weight: 600; }
  `;

  const body = isBps
    ? `<table>
        <tr><td colspan="2" class="ps-addr">${addrHtml}</td></tr>
        <tr><td class="ps-k-wide">BH PO NO:</td><td class="ps-v-wide">${esc(form.po) || "-"}</td></tr>
        <tr><td class="ps-k-wide">BH PO Date:</td><td class="ps-v-wide">${esc(box.po_date) || "-"}</td></tr>
        <tr><td class="ps-k-wide">Invoice No:</td><td class="ps-v-wide">${esc(invText)}</td></tr>
        <tr><td class="ps-k-wide">Material Number:</td><td class="ps-v-wide">${esc(form.material_no) || "-"}</td></tr>
        <tr><td class="ps-k-wide">Quantity:</td><td class="ps-v-wide">${esc(qtyText)}</td></tr>
        <tr><td class="ps-k-wide">Carton:</td><td class="ps-v-wide">${esc(box.carton || "01 OF 01")}</td></tr>
      </table>`
    : `<table>
        <tr><td colspan="4" class="ps-addr">${addrHtml}</td></tr>
        <tr>
          <td class="ps-k">BH PO NO</td><td class="ps-v">${esc(form.po) || "-"}</td>
          <td class="ps-k">Country of Origin</td><td class="ps-v">${esc(form.origin) || "-"}</td>
        </tr>
        <tr>
          <td class="ps-k">BH PO Date</td><td class="ps-v">${esc(box.po_date) || "-"}</td>
          <td class="ps-k">Compound code</td><td class="ps-v">${esc(form.compound_code) || "-"}</td>
        </tr>
        <tr>
          <td class="ps-k">Invoice No &amp; Date:</td><td class="ps-v">${esc(invText)}</td>
          <td class="ps-k">Standard</td><td class="ps-v">${esc(form.standard) || "-"}</td>
        </tr>
        <tr>
          <td class="ps-k">Material Number</td><td class="ps-v">${esc(form.material_no) || "-"}</td>
          <td class="ps-k">Revision</td><td class="ps-v">${esc(form.revision) || "-"}</td>
        </tr>
        <tr>
          <td class="ps-k">QUANTITY</td><td class="ps-v">${esc(qtyText)}</td>
          <td class="ps-k">Carton</td><td class="ps-v">${esc(box.carton || "01 of 01")}</td>
        </tr>
      </table>`;

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>Packing Slip ${esc(form.po)}</title><style>${css}</style></head><body><div class="ps-wrap">${body}</div></body></html>`;
}

export function printPackingSlip(form, box = {}) {
  const win = window.open("", "_blank", "width=700,height=650");
  if (!win) return alert("Please allow pop-ups to print the packing slip.");
  win.document.write(packingSlipHtml(form, box, { forPrint: true }));
  win.document.close();
  win.focus();
  win.print();
}

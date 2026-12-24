import QRCode from "qrcode";
import { FIELDS, displayValueFor } from "./fields";

const esc = (v) =>
  String(v ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));

const ADDR = "A,21/20 , National Highway No 45, MEPZ-SEZ , Tambaram, Chennai, Tamil nadu , India , Pin-600045";
const ADDR_SHORT = "A21/20, MEPZ-SEZ, GST Road, National Highway-45\nTambaram, Chennai-600045, India";

function qrSvgSync(text) {
  let out = "";
  QRCode.toString(String(text || "HORIAKI"), { type: "svg", margin: 0, width: 72 }, (err, svg) => {
    if (!err) out = svg;
  });
  return out;
}

const findTest = (rows, re) => (rows || []).find((t) => re.test(t.test || ""))?.result || "";

const pickMap = (fields, values, re) => {
  const f = (fields || []).find((x) => re.test(x.label || ""));
  return f ? values?.[f.id] : "";
};

export function buildCertificateHtml(type, r, fields = [], tplValues = {}, { forPrint = false } = {}) {
  const show = (id) => displayValueFor(FIELDS.find((f) => f.id === id), r?.[id]);
  const idNum =
    pickMap(fields, tplValues, /i\.?d\.?\s*number/i) ||
    (["draft", undefined].includes(r?.status) ? "[Assigned on generation]" : `DRS / ACOC / ${1000 + (r?.id || 0)}`);
  const todayDot = new Date().toLocaleDateString("en-GB").replace(/\//g, ".");
  const issueDate = pickMap(fields, tplValues, /date of issue/i) || new Date().toLocaleDateString("en-US");
  const reportDate = pickMap(fields, tplValues, /report date/i) || todayDot;
  const qty = pickMap(fields, tplValues, /batch\s*quantity/i) || (r?.quantity ? `${r.quantity} NOS` : "");
  const dim = pickMap(fields, tplValues, /dimension/i) || r?.size || "";
  const lineNo = show("line_no") || pickMap(fields, tplValues, /line\s*no/i) || "";
  const po = r?.po || pickMap(fields, tplValues, /purchase order|p\.?o\.?\s*no/i) || "";
  const matNo = r?.material_no || pickMap(fields, tplValues, /material\s*(nos?|number)/i) || "";
  const desc = r?.material_desc || pickMap(fields, tplValues, /description/i) || "";
  const batch = r?.batch_no || "";
  const comp = r?.compound_code || "";
  const std = r?.standard || "";
  const cure = r?.cure_date || "";
  const exp = r?.expiry_date || "";
  const tests = r?.test_results || [];

  const yf = (val, placeholder = "") => {
    const text = esc(val);
    if (forPrint) return text || "-";
    return text
      ? `<span class="yf">${text}</span>`
      : `<span class="yf yf-empty">[${esc(placeholder || "Fill")}]</span>`;
  };

  const origin = typeof window !== "undefined" ? window.location.origin : "";
  const logoUrl = `${origin}/horiaki-logo.jpeg`;
  const sigUrl = `${origin}/horiaki-sig.jpeg`;
  const qr = qrSvgSync(`${type}|${idNum}|${batch}|${po}|${matNo}`);

  const baseCss = `
    @page { size: A4; margin: 10mm; }
    * { box-sizing: border-box; }
    body { font-family: Arial, Helvetica, sans-serif; margin: 0; padding: 14px; color: #111; background: #fff; font-size: 11px; }
    table { width: 100%; border-collapse: collapse; }
    td, th { border: 1px solid #222; padding: 5px 7px; vertical-align: middle; }
    .c { text-align: center; }
    .b { font-weight: 700; }
    .yf { background: ${forPrint ? "transparent" : "#fef08a"}; padding: 1px 3px; border-radius: 2px; font-weight: 700; }
    .yf-empty { color: #92400e; font-style: italic; font-weight: 400; }
    .qr-row { display: flex; justify-content: flex-end; align-items: center; gap: 10px; margin-top: 10px; }
    .qr-text { text-align: right; font-size: 9.5px; color: #444; line-height: 1.35; }
    @media print { body { padding: 0; } .yf { background: transparent !important; } }
  `;

  if (type === "COC") {
    const hardness = findTest(tests, /^hardness/i) || pickMap(fields, tplValues, /hardness/i);
    const tensile = findTest(tests, /^tensile/i) || pickMap(fields, tplValues, /tensile/i);
    const elong = findTest(tests, /^elongation/i) || pickMap(fields, tplValues, /elongation/i);
    const modulus = findTest(tests, /^modulus/i) || pickMap(fields, tplValues, /modulus/i);
    const sg = findTest(tests, /specific\s*gravity/i) || pickMap(fields, tplValues, /specific\s*gravity/i);
    const cset = findTest(tests, /compression/i) || pickMap(fields, tplValues, /compression\s*set/i);
    const csetDate = pickMap(fields, tplValues, /completion date/i) || todayDot;

    return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>CoC ${esc(batch)}</title><style>${baseCss}
      .hdr-title { font-size: 16px; font-weight: 700; letter-spacing: .3px; }
      .hdr-sub { font-size: 13px; margin-top: 2px; }
    </style></head><body>
      <table>
        <tr>
          <td class="c" style="width:15%"><img src="${logoUrl}" alt="Horiaki" style="height:54px;display:block;margin:0 auto" /></td>
          <td class="c" colspan="5"><div class="hdr-title">HORIAKI INDIA PVT LTD</div><div class="hdr-sub">Certificate of Conformity</div></td>
        </tr>
        <tr><td>I.D. Number:</td><td colspan="5" class="c b">${yf(idNum, "I.D. Number")}</td></tr>
        <tr><td>Place of Issue</td><td colspan="5" class="c">CHENNAI , INDIA</td></tr>
        <tr><td>Address:</td><td colspan="5" class="c" style="font-size:10px">${ADDR}</td></tr>
        <tr>
          <td>Contact Name:</td><td colspan="2" class="c">K.R. Rajendran</td>
          <td class="c">Email:</td><td colspan="2" class="c"><a href="mailto:raj@horiaki.com">raj@horiaki.com</a></td>
        </tr>
        <tr>
          <td class="b">Batch No</td><td class="c">${yf(batch, "Batch No")}</td>
          <td>Vendor Compound :</td><td class="c b">${esc(comp) || "-"}</td>
          <td>BH Standard :</td><td class="c b">${esc(std) || "-"}</td>
        </tr>
        <tr>
          <td>Description:</td><td class="c">${yf(desc, "Description")}</td>
          <td>Batch Quantity :</td><td class="c">${yf(qty, "Quantity")}</td>
          <td>BHP.O. No:</td><td class="c">${yf(po, "PO No")}</td>
        </tr>
        <tr>
          <td>Dimension of the O-ring (ID x C.S)</td><td class="c">${yf(dim, "Size")}</td>
          <td>Dimensional Std:</td><td class="c">SAE AS568</td>
          <td>P.O Line No</td><td class="c">${yf(lineNo, "Line No")}</td>
        </tr>
        <tr>
          <td>Dimensional Inspection standard</td><td colspan="3" class="c">ISO 3601-1, Class A</td>
          <td>Material Nos:</td><td class="c">${yf(matNo, "Material No")}</td>
        </tr>
        <tr>
          <td>Cure Date:</td><td class="c">${yf(cure, "Cure Date")}</td>
          <td>Expiration Date:</td><td class="c">${yf(exp, "Expiry Date")}</td>
          <td>Hardness, Shore A, +/-5, ASTM D2240</td><td class="c">${yf(hardness, "Hardness")}</td>
        </tr>
        <tr>
          <td>Tensile, min.,</td><td class="c">${yf(tensile, "Tensile")}</td>
          <td>Elongation, %</td><td class="c">${yf(elong, "Elongation")}</td>
          <td>Modulus @ 50%/100%</td><td class="c">${yf(modulus, "Modulus")}</td>
        </tr>
        <tr>
          <td>Specific Gravity, ASTM D792</td><td class="c">${yf(sg, "Specific Gravity")}</td>
          <td>Compression Set, % max.</td><td class="c">${yf(cset, "Compression Set")}</td>
          <td>Compression set test completion date</td><td class="c">${yf(csetDate, "Completion Date")}</td>
        </tr>
        <tr>
          <td colspan="6" style="padding:8px">
            <div class="b" style="margin-bottom:3px">ISO 23936-2 , ISO 9001 : 2015</div>
            Certify that the product, supplies/services have been inspected and tested in accordance with the conditions and requirements of the contract or purchase order, and unless otherwise noted, conform in all respects to the specifications, ISO 23936-2 , ISO 9001 : 2015 and related Drawings.
          </td>
        </tr>
        <tr>
          <td>Signed:</td>
          <td colspan="2" class="c"><img src="${sigUrl}" alt="Signature" style="height:36px;display:block;margin:0 auto" /></td>
          <td>Position of Authorised Person:</td>
          <td colspan="2" class="c b">Manager Quality</td>
        </tr>
        <tr>
          <td>Full name of Authorised Person:</td><td colspan="2" class="c b">Raghuram</td>
          <td colspan="3"></td>
        </tr>
        <tr><td>Date of Issue:</td><td colspan="5" class="c">${yf(issueDate, "Date of Issue")}</td></tr>
        <tr><td>Other relevant conforming standards:</td><td colspan="5" class="c">ISO 23936-2, ISO 9001:2015</td></tr>
        <tr><td>Imposed Limitations:</td><td colspan="5" class="c b">NA</td></tr>
      </table>
      <div class="qr-row">
        <div class="qr-text">Official Certificate of Conformity<br/>Verify Authenticity via Secure Portal</div>
        <div>${qr}</div>
      </div>
    </body></html>`;
  }

  // COA
  const client = r?.client_name ? `TO M/S. ${String(r.client_name).toUpperCase()}` : "TO M/S Baker Hughes";
  const f1 = r?.standard?.includes("BPS") ? "170°cx10Mins" : "170°cx10Mins";
  const f2 = r?.standard?.includes("BPS") ? "230°cx16Hours" : "230°cx16Hours";
  const testRows = (tests.length ? tests : [{ test: "-", unit: "-", spec: "-", method: "-", result: "" }])
    .map(
      (t) => `<tr>
        <td>${esc(t.test)}</td>
        <td class="c">${esc(t.unit || "-")}</td>
        <td class="c">${esc(t.spec || "-")}</td>
        <td class="c">${esc(t.method || "-")}</td>
        <td class="c">${yf(t.result, "Observed")}</td>
      </tr>`
    )
    .join("");

  return `<!DOCTYPE html><html><head><meta charset="utf-8"><title>CoA ${esc(batch)}</title><style>${baseCss}
    .coa-top { display: flex; justify-content: space-between; align-items: flex-start; margin-bottom: 6px; }
    .coa-brand { font-family: Georgia, 'Times New Roman', serif; font-size: 16px; font-weight: 700; text-decoration: underline; margin-bottom: 4px; }
    .coa-cols { display: grid; grid-template-columns: 1fr 1fr; gap: 16px; font-size: 10.5px; line-height: 1.4; margin-bottom: 8px; }
  </style></head><body>
    <div class="coa-top">
      <div class="coa-brand">Horiaki India Pvt. Ltd</div>
      <div style="font-size:10.5px"><b>QA/R/04</b> &nbsp;&nbsp; Rev.: 01</div>
    </div>
    <div class="coa-cols">
      <div><b><u>Production Facility:</u></b><br/>${ADDR_SHORT.replace(/\n/g, "<br/>")}<br/><b>Email:</b> raj@horiaki.com</div>
      <div><b><u>Head Office:</u></b><br/>${ADDR_SHORT.replace(/\n/g, "<br/>")}</div>
    </div>
    <p style="margin:6px 0 8px"><b>TO.M/S</b> &nbsp;&nbsp;&nbsp;&nbsp; <b>${esc(client)}</b></p>
    <table style="margin-bottom:10px">
      <tr><th colspan="4" class="c">MANDATORY DATA</th></tr>
      <tr>
        <td style="width:24%"><b>Report No:</b> QA/R/04</td>
        <td style="width:38%"><b>Rheometric Characteristics</b> (ODRXgen100 170°Cx10Min)</td>
        <td colspan="2"><b>Specimens :</b> Test Slab, Test buttons, O-Rings</td>
      </tr>
      <tr>
        <td><b>Compound Code:</b> ${esc(comp) || "-"}</td>
        <td><b>BHP.O. No:</b> ${yf(po, "PO No")}</td>
        <td><b>Curing Condition:</b><br/>Test Slab, Test Buttons</td>
        <td><b>Post Cure</b></td>
      </tr>
      <tr>
        <td><b>BH Standard:</b> ${esc(std) || "-"}</td>
        <td><b>P.O Line No:</b> ${yf(lineNo, "Line No")}</td>
        <td>${f1}</td>
        <td>${f2}</td>
      </tr>
      <tr>
        <td><b>Shelf Life:</b> (Compound) 90Days</td>
        <td><b>Material Nos:</b> ${yf(matNo, "Material No")}</td>
        <td>${f1}</td>
        <td>${f2}</td>
      </tr>
      <tr>
        <td><b>Description:</b> ${yf(desc, "Description")}</td>
        <td><b>Report Date:</b> ${yf(reportDate, "Report Date")}</td>
        <td colspan="2"><b>Batch No.:</b> ${yf(batch, "Batch No")}</td>
      </tr>
    </table>
    <table>
      <tr><th colspan="5" class="c">TEST RESULTS</th></tr>
      <tr>
        <th style="text-align:left">Original Properties</th>
        <th class="c">U.M.</th>
        <th class="c">Spec.</th>
        <th class="c">Test Method</th>
        <th class="c">Observation</th>
      </tr>
      ${testRows}
    </table>
    <p class="c" style="font-style:italic;margin:8px 0 12px;font-size:10.5px">Physical tests were performed in accordance with ASTM / ISO Standards</p>
    <div style="display:flex;justify-content:space-between;align-items:flex-end;margin-top:12px">
      <div>
        <div class="b" style="margin-bottom:4px">Authorized Signatory</div>
        <img src="${sigUrl}" alt="Signature" style="height:38px;display:block;margin-bottom:3px" />
        <div class="b">Raghuram (Manager Quality)</div>
      </div>
      <div style="text-align:right">
        <div>${qr}</div>
        <div style="font-size:9px;color:#555;margin-top:2px">Scan for Digital Verification</div>
      </div>
    </div>
  </body></html>`;
}

export function certificateHtml(type, r) {
  return buildCertificateHtml(type, r, [], {}, { forPrint: false });
}

export function modelCertificateHtml(_templateHtml, fields, values, { forPrint = false, form = {}, saved = null, type = "COC" } = {}) {
  return buildCertificateHtml(type, { ...form, id: saved?.id, status: saved?.status }, fields, values, { forPrint });
}

export function printModelCertificate(title, _templateHtml, fields, values, extra = {}) {
  const win = window.open("", "_blank", "width=950,height=900");
  if (!win) return alert("Please allow pop-ups to open the certificate.");
  win.document.write(buildCertificateHtml(extra.type || "COC", extra.record || {}, fields, values, { forPrint: true }));
  win.document.title = title;
  win.document.close();
  win.focus();
  win.print();
}

export function printCertificate(type, record) {
  const win = window.open("", "_blank", "width=900,height=900");
  if (!win) return alert("Please allow pop-ups to open the certificate.");
  win.document.write(buildCertificateHtml(type, record, [], {}, { forPrint: true }));
  win.document.close();
  win.focus();
  win.print();
}

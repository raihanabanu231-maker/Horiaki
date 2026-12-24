import { displayValueFor, FIELDS } from "./fields";

const testVal = (form, pattern) => {
  const row = (form?.test_results || []).find((r) => pattern.test(r.test || ""));
  return row?.result || "";
};

const todayDot = () => new Date().toLocaleDateString("en-GB").replace(/\//g, ".");

// Matches a template field's label to a value on the batch form or test results. First match wins.
const RULES = [
  [/i\.?d\.?\s*number/i, (_f, s) => (s?.id ? `DRS / ACOC / ${1000 + s.id}` : "")],
  [/(report date|date of issue)\W*$/i, () => todayDot()],
  [/compression set.*completion date/i, () => todayDot()],
  [/batch\s*quantity/i, (f) => (f.quantity ? `${f.quantity} NOS` : "")],
  [/batch\s*no/i, (f) => f.batch_no],
  [/(baker.*material|material\s*(nos?|number))/i, (f) => f.material_no],
  [/(bh\s*po\s*line|p\.?o\.?\s*line|line\s*no)/i, (f) => displayValueFor(FIELDS.find((x) => x.id === "line_no"), f.line_no)],
  [/(purchase order|bh\s*p\.?o\.?\s*no|p\.?o\.?\s*no)/i, (f) => f.po],
  [/compound\s*code/i, (f) => f.compound_code],
  [/(bh\s*standard|baker specification)/i, (f) => f.standard],
  [/revision/i, (f) => f.revision],
  [/size and description/i, (f) => f.material_desc],
  [/dimension of the o-ring/i, (f) => f.size],
  [/cure date/i, (f) => f.cure_date],
  [/expir(y|ation) date/i, (f) => f.expiry_date],
  [/compound used/i, (f) => (String(f.standard || "").includes("FFKM") || String(f.material_desc || "").includes("FFKM") ? "FFKM" : "FKM")],
  [/fluorine\s*content/i, (f) => testVal(f, /fluorine/i)],
  [/specific\s*gravity/i, (f) => testVal(f, /specific\s*gravity/i)],
  [/heat aged.*hardness/i, (f) => testVal(f, /heat aged.*hardness/i)],
  [/heat aged.*tensile/i, (f) => testVal(f, /heat aged.*tensile/i)],
  [/heat aged.*elongation/i, (f) => testVal(f, /heat aged.*elongation/i)],
  [/fuel c.*hardness/i, (f) => testVal(f, /fuel c.*hardness/i)],
  [/fuel c.*volume/i, (f) => testVal(f, /fuel c.*volume/i)],
  [/fuel c.*tensile/i, (f) => testVal(f, /fuel c.*tensile/i)],
  [/fuel c.*elongation/i, (f) => testVal(f, /fuel c.*elongation/i)],
  [/irm\s*903.*hardness/i, (f) => testVal(f, /irm.*hardness/i)],
  [/irm\s*903.*volume/i, (f) => testVal(f, /irm.*volume/i)],
  [/irm\s*903.*tensile/i, (f) => testVal(f, /irm.*tensile/i)],
  [/irm\s*903.*elongation/i, (f) => testVal(f, /irm.*elongation/i)],
  [/hardness/i, (f) => testVal(f, /^hardness/i)],
  [/tensile/i, (f) => testVal(f, /^tensile/i)],
  [/elongation/i, (f) => testVal(f, /^elongation/i)],
  [/modulus/i, (f) => testVal(f, /^modulus/i)],
  [/compression\s*set/i, (f) => testVal(f, /compression/i)],
];

export function autoValue(label, form, saved) {
  const rule = RULES.find(([re]) => re.test(String(label || "").trim()));
  return (rule && rule[1](form || {}, saved)) || "";
}

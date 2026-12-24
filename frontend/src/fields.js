// Single source of truth for every Column A label + Column B input behaviour.
// type: "text" | "date" | "combo" (dropdown you can also type a custom value into)
//
// NOTE: combo fields no longer carry a hardcoded `options` array. Their choices
// live in the database (dropdown_options table) and are fetched at runtime —
// see api.js (getOptions/addOption/deleteOption) and components/OptionsManager.js.
//
// `placeholder` is just a light gray example shown in an empty field — it is
// NOT the field's value. A fresh/new label starts completely blank so every
// label you create reflects only what you actually typed.
export const COMBO_FIELD_IDS = ["revision", "standard", "vendor_code", "compound_code", "origin"];

export const FIELDS = [
  { id: "po", label: "1. BH Purchase Order No", placeholder: "e.g. 4513612724", type: "text" },
  { id: "material_no", label: "2. BH Material No", placeholder: "e.g. N912000184", type: "text" },
  { id: "revision", label: "3. Revision", placeholder: "e.g. C", type: "combo" },
  { id: "line_no", label: "4. BH Line No", placeholder: "e.g. 10", type: "text" },
  { id: "material_desc", label: "5. BH Material Description", placeholder: "e.g. O-RING 152 FKM-75", type: "text" },
  { id: "batch_no", label: "6. Batch Number", placeholder: "e.g. 13052026-F75", type: "text" },
  { id: "standard", label: "7. BH Standard", placeholder: "e.g. EL07 Rev.T", type: "combo" },
  { id: "package_date", label: "8. Package Date", placeholder: "", type: "date" },
  { id: "vendor_code", label: "9. Vendor Code", placeholder: "e.g. 10116119", type: "combo" },
  { id: "compound_code", label: "10. Compound Code", placeholder: "e.g. HK0158", type: "combo" },
  { id: "quantity", label: "11. Quantity", placeholder: "e.g. 25", type: "text" },
  { id: "size", label: "12. Size", placeholder: "e.g. ID 82.22 X 2.62mm", type: "text" },
  { id: "cure_date", label: "13. Cure Date", placeholder: "e.g. 2Q2026", type: "text" },
  { id: "expiry_date", label: "14. Expiry Date", placeholder: "e.g. 2Q2036", type: "text" },
  { id: "origin", label: "15. Country of Origin", placeholder: "e.g. IN", type: "combo" },
];

// A brand-new label starts completely blank — no sample data pre-filled.
// Only the company title is kept, since it's constant across every label you make.
export const DEFAULT_FORM = FIELDS.reduce(
  (acc, f) => {
    acc[f.id] = "";
    return acc;
  },
  { company: "Baker Hughes INTEQ GmbH", manufacturer: "", client_name: "", test_results: [] }
);

// Converts a raw stored value into what should actually appear on the label/barcode.
export function displayValueFor(field, raw) {
  if (!raw) return raw;
  if (field.type === "date") {
    const [y, m, d] = raw.split("-");
    if (y && m && d) return `${d}/${m}/${y}`;
  }
  if (field.id === "line_no") {
    const digitsOnly = raw.replace(/\D/g, "");
    if (digitsOnly) return digitsOnly.padStart(5, "0");
  }
  return raw;
}

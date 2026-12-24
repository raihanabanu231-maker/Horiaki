const pool = require("./db");

// Column A (field name) is fixed by these columns.
// Column B (the value) is whatever the user typed for each field.
const CREATE_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS labels (
  id SERIAL PRIMARY KEY,
  company TEXT DEFAULT 'Baker Hughes INTEQ GmbH',
  manufacturer TEXT DEFAULT '',
  po TEXT DEFAULT '',
  material_no TEXT DEFAULT '',
  revision TEXT DEFAULT '',
  line_no TEXT DEFAULT '',
  material_desc TEXT DEFAULT '',
  batch_no TEXT DEFAULT '',
  standard TEXT DEFAULT '',
  package_date TEXT DEFAULT '',
  vendor_code TEXT DEFAULT '',
  compound_code TEXT DEFAULT '',
  quantity TEXT DEFAULT '',
  size TEXT DEFAULT '',
  cure_date TEXT DEFAULT '',
  expiry_date TEXT DEFAULT '',
  origin TEXT DEFAULT '',
  created_at TIMESTAMPTZ DEFAULT now(),
  updated_at TIMESTAMPTZ DEFAULT now()
);
`;

// Stores the choices shown in each dropdown (Revision, BH Standard, Vendor Code,
// Compound Code, Country of Origin) so they can be edited from the app instead
// of being fixed in the frontend code.
const CREATE_OPTIONS_TABLE_SQL = `
CREATE TABLE IF NOT EXISTS dropdown_options (
  id SERIAL PRIMARY KEY,
  field_id TEXT NOT NULL,
  value TEXT NOT NULL,
  created_at TIMESTAMPTZ DEFAULT now(),
  UNIQUE (field_id, value)
);
`;

// Seed values so the dropdowns aren't empty the very first time the app runs.
// After this, everything is managed from the database / the app's UI.
const DEFAULT_OPTIONS = {
  revision: ["A", "B", "C", "D", "E", "F"],
  standard: ["EL07 Rev.T", "EL07", "EL03", "EL05", "EL09"],
  vendor_code: ["10116119", "10123456", "10198732"],
  compound_code: ["HK0158", "HK0203", "HK0311"],
  origin: ["IN", "DE", "US", "CN", "MX", "JP"],
};

async function seedDefaultOptions() {
  const { rows } = await pool.query("SELECT COUNT(*)::int AS count FROM dropdown_options");
  if (rows[0].count > 0) return; // already seeded / already has real data, don't overwrite

  const inserts = [];
  for (const [fieldId, values] of Object.entries(DEFAULT_OPTIONS)) {
    for (const value of values) {
      inserts.push(pool.query(
        "INSERT INTO dropdown_options (field_id, value) VALUES ($1, $2) ON CONFLICT DO NOTHING",
        [fieldId, value]
      ));
    }
  }
  await Promise.all(inserts);
  console.log("dropdown_options seeded with default values.");
}

async function initSchema() {
  await pool.query(CREATE_TABLE_SQL);
  await pool.query(CREATE_OPTIONS_TABLE_SQL);
  await pool.query(`ALTER TABLE labels
    ADD COLUMN IF NOT EXISTS client_name TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS test_results JSONB DEFAULT '[]',
    ADD COLUMN IF NOT EXISTS status TEXT DEFAULT 'pending',
    ADD COLUMN IF NOT EXISTS approved_by TEXT DEFAULT '',
    ADD COLUMN IF NOT EXISTS approved_at TIMESTAMPTZ`);
  await pool.query("ALTER TABLE labels ADD COLUMN IF NOT EXISTS splits JSONB DEFAULT '[]'");
  await pool.query("ALTER TABLE labels ALTER COLUMN status SET DEFAULT 'draft'");
  await pool.query("UPDATE labels SET status = 'draft' WHERE status IN ('pending','approved','rejected')");
  await seedDefaultOptions();
  console.log("labels and dropdown_options tables are ready.");
}

module.exports = { initSchema };

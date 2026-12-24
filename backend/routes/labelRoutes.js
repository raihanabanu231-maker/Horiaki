const express = require("express");
const router = express.Router();
const pool = require("../db");

// Every editable field (Column B) that lives on a label record.
const FIELDS = [
  "company",
  "client_name",
  "test_results",
  "manufacturer",
  "po",
  "material_no",
  "revision",
  "line_no",
  "material_desc",
  "batch_no",
  "standard",
  "package_date",
  "vendor_code",
  "compound_code",
  "quantity",
  "size",
  "cure_date",
  "expiry_date",
  "origin",
];

const toValues = (body) =>
  FIELDS.map((f) => (f === "test_results" ? JSON.stringify(body[f] || []) : body[f] ?? ""));

// GET /api/labels -> list all saved labels, most recent first
router.get("/", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM labels ORDER BY created_at DESC");
    res.json(result.rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/labels/:id -> single label
router.get("/:id", async (req, res) => {
  try {
    const result = await pool.query("SELECT * FROM labels WHERE id = $1", [req.params.id]);
    if (result.rows.length === 0) return res.status(404).json({ error: "Label not found" });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/labels -> create a new label record
router.post("/", async (req, res) => {
  try {
    const values = toValues(req.body);
    const columns = FIELDS.join(", ");
    const placeholders = FIELDS.map((_, i) => `$${i + 1}`).join(", ");
    const result = await pool.query(
      `INSERT INTO labels (${columns}) VALUES (${placeholders}) RETURNING *`,
      values
    );
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// PUT /api/labels/:id -> update an existing label
router.put("/:id", async (req, res) => {
  try {
    const values = toValues(req.body);
    const setClause = FIELDS.map((f, i) => `${f} = $${i + 1}`).join(", ");
    const result = await pool.query(
      `UPDATE labels SET ${setClause}, status = 'draft', splits = '[]', approved_by = '', approved_at = NULL, updated_at = now() WHERE id = $${FIELDS.length + 1} RETURNING *`,
      [...values, req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Label not found" });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// Workflow: each status lists the statuses it can be reached from.
const FROM = {
  generated: ["draft"],
  sent: ["generated"],
  acknowledged: ["generated", "sent"],
  revision_required: ["generated", "sent", "acknowledged"],
  printed: ["label_generated"],
};

router.post("/:id/status", async (req, res) => {
  const { status, approved_by = "" } = req.body;
  if (!FROM[status]) return res.status(400).json({ error: "Invalid status" });
  if (status === "acknowledged" && !approved_by.trim())
    return res.status(400).json({ error: "Enter who approved it" });
  try {
    const result = await pool.query(
      `UPDATE labels SET status = $1,
         approved_by = CASE WHEN $1::text = 'acknowledged' THEN $2 ELSE approved_by END,
         approved_at = CASE WHEN $1::text = 'acknowledged' THEN now() ELSE approved_at END
       WHERE id = $3 AND status = ANY($4) RETURNING *`,
      [status, approved_by.trim(), req.params.id, FROM[status]]
    );
    if (!result.rows.length) return res.status(409).json({ error: "Not allowed at this stage" });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// Split delivery: one barcode label quantity per shipment, only after acknowledgement.
router.post("/:id/split", async (req, res) => {
  const qty = Number(req.body.qty);
  if (!Number.isInteger(qty) || qty <= 0) return res.status(400).json({ error: "Enter a whole quantity" });
  try {
    const result = await pool.query(
      `UPDATE labels SET splits = splits || to_jsonb($1::int), status = 'label_generated'
       WHERE id = $2 AND status IN ('acknowledged','label_generated','printed')
         AND $1::int + (SELECT COALESCE(SUM(v::int), 0) FROM jsonb_array_elements_text(splits) v)
             <= COALESCE(NULLIF(regexp_replace(quantity, '\\D', '', 'g'), '')::int, 0)
       RETURNING *`,
      [qty, req.params.id]
    );
    if (!result.rows.length) return res.status(409).json({ error: "Not approved, or more than the order quantity left" });
    res.json(result.rows[0]);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/labels/:id -> remove a label record
router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query("DELETE FROM labels WHERE id = $1 RETURNING id", [
      req.params.id,
    ]);
    if (result.rows.length === 0) return res.status(404).json({ error: "Label not found" });
    res.json({ message: "Deleted", id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

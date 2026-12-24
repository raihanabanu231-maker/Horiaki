const express = require("express");
const router = express.Router();
const pool = require("../db");

// GET /api/options -> all dropdown options, grouped by field_id
// Response shape: { revision: ["A","B",...], vendor_code: [...], ... }
router.get("/", async (req, res) => {
  try {
    const result = await pool.query(
      "SELECT id, field_id, value FROM dropdown_options ORDER BY field_id, value"
    );
    const grouped = {};
    for (const row of result.rows) {
      if (!grouped[row.field_id]) grouped[row.field_id] = [];
      grouped[row.field_id].push({ id: row.id, value: row.value });
    }
    res.json(grouped);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// POST /api/options -> add a new option value for a field
// body: { field_id: "revision", value: "G" }
router.post("/", async (req, res) => {
  try {
    const { field_id, value } = req.body;
    if (!field_id || !value || !value.trim()) {
      return res.status(400).json({ error: "field_id and value are required" });
    }
    const result = await pool.query(
      `INSERT INTO dropdown_options (field_id, value)
       VALUES ($1, $2)
       ON CONFLICT (field_id, value) DO NOTHING
       RETURNING *`,
      [field_id, value.trim()]
    );
    // If it already existed, ON CONFLICT DO NOTHING returns no row — just report success either way.
    if (result.rows.length === 0) {
      return res.status(200).json({ field_id, value: value.trim(), alreadyExisted: true });
    }
    res.status(201).json(result.rows[0]);
  } catch (err) {
    res.status(400).json({ error: err.message });
  }
});

// DELETE /api/options/:id -> remove a single option
router.delete("/:id", async (req, res) => {
  try {
    const result = await pool.query(
      "DELETE FROM dropdown_options WHERE id = $1 RETURNING id",
      [req.params.id]
    );
    if (result.rows.length === 0) return res.status(404).json({ error: "Option not found" });
    res.json({ message: "Deleted", id: result.rows[0].id });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;

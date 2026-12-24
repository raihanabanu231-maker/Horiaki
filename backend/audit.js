const pool = require("./db");

const init = () => pool.query(`CREATE TABLE IF NOT EXISTS audit_log (
  id SERIAL PRIMARY KEY, action TEXT, batch TEXT, status TEXT, at TIMESTAMPTZ DEFAULT now())`);

// Records every successful create, edit, status change and delete.
function track(req, res, next) {
  if (req.method === "GET") return next();
  const json = res.json.bind(res);
  res.json = (body) => {
    if (res.statusCode < 400) {
      const action = req.path.endsWith("/status") ? "Status change" : req.path.endsWith("/split") ? "Barcode split"
        : { POST: "Created", PUT: "Edited", DELETE: "Deleted" }[req.method];
      pool.query("INSERT INTO audit_log (action, batch, status) VALUES ($1,$2,$3)",
        [action, body.batch_no || `#${body.id}`, body.status || ""]).catch((e) => console.error(e.message));
    }
    return json(body);
  };
  next();
}

const list = async (req, res) => {
  try {
    res.json((await pool.query("SELECT * FROM audit_log ORDER BY id DESC LIMIT 200")).rows);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
};

module.exports = { init, track, list };

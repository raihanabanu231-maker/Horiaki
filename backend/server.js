require("dotenv").config();
const express = require("express");
const cors = require("cors");
const labelRoutes = require("./routes/labelRoutes");
const optionRoutes = require("./routes/optionRoutes");
const { initSchema } = require("./initSchema");

const app = express();
const PORT = process.env.PORT || 5000;

app.use(cors());
app.use(express.json());

const fs = require("fs");
const path = require("path");
const audit = require("./audit");
app.use("/api/labels", audit.track, labelRoutes);
app.get("/api/audit", audit.list);
app.use("/api/options", optionRoutes);
app.use("/api/templates", require("./routes/templateRoutes"));

const buildDir = path.join(__dirname, "../frontend/build");
if (fs.existsSync(buildDir)) {
  app.use(express.static(buildDir));
  app.get("*", (req, res) => res.sendFile(path.join(buildDir, "index.html")));
} else {
  app.get("/", (req, res) => {
    res.send("PO Barcode Label Generator API is running (PostgreSQL/Neon).");
  });
}

initSchema()
  .then(audit.init)
  .then(() => {
    app.listen(PORT, () => console.log(`Server running on port ${PORT}`));
  })
  .catch((err) => {
    console.error("Database connection/setup error:", err.message);
    process.exit(1);
  });

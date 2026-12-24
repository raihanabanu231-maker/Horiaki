const { Pool } = require("pg");

// Neon (and most managed Postgres hosts) require SSL.
// Using rejectUnauthorized: false avoids local CA-cert issues in dev;
// Neon's own certs are trusted in production hosting environments too.
const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: { rejectUnauthorized: false },
});

pool.on("error", (err) => {
  console.error("Unexpected error on idle Postgres client", err);
});

module.exports = pool;

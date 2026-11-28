import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 5,                       // serverless: 1 koneksi per instance
  idleTimeoutMillis: 10000,     // lepas koneksi lebih cepat saat idle
  connectionTimeoutMillis: 15000,
  allowExitOnIdle: true
});


pool.on("error", (err) => {
  console.error("Koneksi idle database terputus:", err.message);
});
import pg from "pg";
import dotenv from "dotenv";

dotenv.config();

const { Pool } = pg;

export const pool = new Pool({
  connectionString: process.env.DATABASE_URL,
  ssl: {
    rejectUnauthorized: false,
  },
  max: 1,                       // serverless: 1 koneksi per instance
  idleTimeoutMillis: 10000,     // lepas koneksi lebih cepat saat idle
  connectionTimeoutMillis: 10000,
});


pool.on("error", (err) => {
  console.error("Koneksi idle database terputus:", err.message);
});
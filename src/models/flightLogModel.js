import { pool } from "../config/db.js";

export const FlightLogModel = {
  async getNextMissionCode(yearInput) {
    const year = /^\d{4}$/.test(String(yearInput || ""))
      ? String(yearInput)
      : String(new Date().getFullYear());
    const prefix = `TF-${year}-`;

    const { rows } = await pool.query(
      "SELECT mission_code FROM flight_logs WHERE mission_code ILIKE $1",
      [`${prefix}%`]
    );

    let maxNum = 0;
    for (const row of rows) {
      const match = String(row.mission_code || "").trim().match(/(\d+)$/);
      if (match) {
        const num = Number.parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    const nextNum = Math.max(maxNum, rows.length) + 1;
    return `${prefix}${String(nextNum).padStart(3, "0")}`;
  },

  async getAll() {
    const { rows } = await pool.query(`
      SELECT
        fl.*,
        CASE
          WHEN c.id IS NOT NULL THEN json_build_object(
            'id', c.id,
            'sku', c.sku,
            'name', c.name,
            'category', c.category
          )
          ELSE NULL
        END AS components
      FROM flight_logs fl
      LEFT JOIN components c ON fl.component_id = c.id
      ORDER BY fl.flight_date DESC
    `);
    return rows;
  },

  async getById(id) {
    const { rows } = await pool.query(
      `SELECT
        fl.*,
        CASE
          WHEN c.id IS NOT NULL THEN json_build_object(
            'id', c.id,
            'sku', c.sku,
            'name', c.name,
            'category', c.category,
            'specifications', c.specifications
          )
          ELSE NULL
        END AS components
      FROM flight_logs fl
      LEFT JOIN components c ON fl.component_id = c.id
      WHERE fl.id = $1`,
      [id]
    );
    return rows[0];
  },

  async create(payload) {
    const {
      mission_code,
      airframe_name,
      component_id = null,
      flight_date,
      location,
      duration_minutes,
      weather_condition,
      flight_status = "Success",
      evaluation_notes = null,
    } = payload;

    try {
      const afRes = await pool.query(
        "SELECT status FROM airframes WHERE name = $1 LIMIT 1",
        [airframe_name]
      );
      if (afRes.rows[0] && afRes.rows[0].status !== "Active") {
        throw new Error(
          `Airframe "${airframe_name}" berstatus ${afRes.rows[0].status} dan tidak dapat digunakan untuk log terbang baru.`
        );
      }
    } catch (err) {
      if (err.message.includes("tidak dapat digunakan")) throw err;
    }

    const { rows } = await pool.query(
      `INSERT INTO flight_logs (
        mission_code, airframe_name, component_id, flight_date,
        location, duration_minutes, weather_condition, flight_status, evaluation_notes
      )
      VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9)
      RETURNING *`,
      [
        mission_code,
        airframe_name,
        component_id,
        flight_date,
        location,
        duration_minutes,
        weather_condition,
        flight_status,
        evaluation_notes,
      ]
    );
    return rows[0];
  },

  async update(id, payload) {
    const {
      mission_code,
      airframe_name,
      component_id,
      flight_date,
      location,
      duration_minutes,
      weather_condition,
      flight_status,
      evaluation_notes,
    } = payload;

    const { rows } = await pool.query(
      `UPDATE flight_logs
       SET mission_code = COALESCE($1, mission_code),
           airframe_name = COALESCE($2, airframe_name),
           component_id = COALESCE($3, component_id),
           flight_date = COALESCE($4, flight_date),
           location = COALESCE($5, location),
           duration_minutes = COALESCE($6, duration_minutes),
           weather_condition = COALESCE($7, weather_condition),
           flight_status = COALESCE($8, flight_status),
           evaluation_notes = COALESCE($9, evaluation_notes)
       WHERE id = $10
       RETURNING *`,
      [
        mission_code,
        airframe_name,
        component_id,
        flight_date,
        location,
        duration_minutes,
        weather_condition,
        flight_status,
        evaluation_notes,
        id,
      ]
    );
    return rows[0];
  },

  async remove(id) {
    const { rowCount } = await pool.query(
      "DELETE FROM flight_logs WHERE id = $1",
      [id]
    );
    return rowCount > 0;
  },
};
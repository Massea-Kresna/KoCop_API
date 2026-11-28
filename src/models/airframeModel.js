import { pool } from "../config/db.js";

let tablesReadyPromise = null;

function ensureTables() {
  if (!tablesReadyPromise) {
    tablesReadyPromise = (async () => {
      await pool.query(`
        CREATE TABLE IF NOT EXISTS airframes (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          name VARCHAR(255) NOT NULL,
          airframe_type VARCHAR(100) NOT NULL DEFAULT 'Multirotor',
          status VARCHAR(50) NOT NULL DEFAULT 'Active',
          notes TEXT,
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
      await pool.query(`
        CREATE TABLE IF NOT EXISTS airframe_components (
          id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
          airframe_id UUID NOT NULL REFERENCES airframes(id) ON DELETE CASCADE,
          component_id UUID NOT NULL REFERENCES components(id) ON DELETE CASCADE,
          role VARCHAR(100) NOT NULL,
          qty INTEGER NOT NULL DEFAULT 1 CHECK (qty > 0),
          created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
        );
      `);
    })().catch((err) => {
      tablesReadyPromise = null;
      throw err;
    });
  }
  return tablesReadyPromise;
}

function normalizeItems(items = []) {
  const merged = new Map();
  for (const raw of items) {
    if (!raw?.component_id) continue;
    const qty = Math.max(1, Number.parseInt(raw.qty, 10) || 1);
    const role = String(raw.role || "Component").trim() || "Component";
    const key = `${raw.component_id}::${role}`;
    if (merged.has(key)) {
      merged.get(key).qty += qty;
    } else {
      merged.set(key, { component_id: raw.component_id, role, qty });
    }
  }
  return Array.from(merged.values());
}

export const AirframeModel = {
  async getAll() {
    await ensureTables();
    const { rows } = await pool.query(`
      SELECT
        a.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', ac.id,
              'component_id', ac.component_id,
              'role', ac.role,
              'qty', ac.qty,
              'sku', c.sku,
              'name', c.name,
              'category', c.category,
              'condition_status', c.condition_status
            )
            ORDER BY ac.created_at ASC
          ) FILTER (WHERE ac.id IS NOT NULL),
          '[]'::json
        ) AS components
      FROM airframes a
      LEFT JOIN airframe_components ac ON ac.airframe_id = a.id
      LEFT JOIN components c ON c.id = ac.component_id
      GROUP BY a.id
      ORDER BY a.created_at DESC
    `);
    return rows;
  },

  async getById(id) {
    await ensureTables();
    const { rows } = await pool.query(
      `
      SELECT
        a.*,
        COALESCE(
          json_agg(
            json_build_object(
              'id', ac.id,
              'component_id', ac.component_id,
              'role', ac.role,
              'qty', ac.qty,
              'sku', c.sku,
              'name', c.name,
              'category', c.category,
              'stock_qty', c.stock_qty,
              'condition_status', c.condition_status,
              'image_url', c.image_url
            )
            ORDER BY ac.created_at ASC
          ) FILTER (WHERE ac.id IS NOT NULL),
          '[]'::json
        ) AS components
      FROM airframes a
      LEFT JOIN airframe_components ac ON ac.airframe_id = a.id
      LEFT JOIN components c ON c.id = ac.component_id
      WHERE a.id = $1
      GROUP BY a.id
      `,
      [id]
    );
    return rows[0];
  },

  async create(payload) {
    await ensureTables();
    const {
      name,
      airframe_type = "Multirotor",
      status = "Active",
      notes = null,
      components = [],
    } = payload;

    const items = normalizeItems(components);
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const { rows } = await client.query(
        `INSERT INTO airframes (name, airframe_type, status, notes)
         VALUES ($1, $2, $3, $4)
         RETURNING *`,
        [name, airframe_type, status, notes]
      );
      const airframe = rows[0];

      for (const item of items) {
        const compRes = await client.query(
          "SELECT id, name, stock_qty, condition_status FROM components WHERE id = $1 FOR UPDATE",
          [item.component_id]
        );
        const comp = compRes.rows[0];
        if (!comp) {
          throw new Error("Komponen tidak ditemukan di katalog.");
        }
        if (comp.condition_status !== "Ready") {
          throw new Error(
            `Komponen "${comp.name}" berstatus ${comp.condition_status} dan tidak dapat dipasang ke airframe.`
          );
        }
        if (comp.stock_qty < item.qty) {
          throw new Error(
            `Stok "${comp.name}" tidak mencukupi (tersedia ${comp.stock_qty}, dibutuhkan ${item.qty}).`
          );
        }

        await client.query(
          `UPDATE components
           SET stock_qty = stock_qty - $1,
               condition_status = CASE
                 WHEN stock_qty - $1 <= 0 THEN 'Stok Kosong'
                 WHEN condition_status IN ('Stok Kosong', 'Stok Habis') THEN 'Ready'
                 ELSE condition_status
               END
           WHERE id = $2`,
          [item.qty, item.component_id]
        );
        await client.query(
          `INSERT INTO airframe_components (airframe_id, component_id, role, qty)
           VALUES ($1, $2, $3, $4)`,
          [airframe.id, item.component_id, item.role, item.qty]
        );
      }

      await client.query("COMMIT");
      return await this.getById(airframe.id);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },

  async update(id, payload) {
    await ensureTables();
    const {
      name,
      airframe_type,
      status,
      notes,
      components = [],
    } = payload;

    const items = normalizeItems(components);
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const existingRes = await client.query(
        "SELECT id FROM airframes WHERE id = $1 FOR UPDATE",
        [id]
      );
      if (!existingRes.rows[0]) {
        await client.query("ROLLBACK");
        return null;
      }

      // Kembalikan stok komponen lama terlebih dahulu
      const oldItemsRes = await client.query(
        "SELECT component_id, qty FROM airframe_components WHERE airframe_id = $1",
        [id]
      );
      for (const oldItem of oldItemsRes.rows) {
        await client.query(
          `UPDATE components
           SET stock_qty = stock_qty + $1,
               condition_status = CASE
                 WHEN stock_qty + $1 <= 0 THEN 'Stok Kosong'
                 WHEN condition_status IN ('Stok Kosong', 'Stok Habis') THEN 'Ready'
                 ELSE condition_status
               END
           WHERE id = $2`,
          [oldItem.qty, oldItem.component_id]
        );
      }

      await client.query(
        "DELETE FROM airframe_components WHERE airframe_id = $1",
        [id]
      );

      await client.query(
        `UPDATE airframes
         SET name = COALESCE($1, name),
             airframe_type = COALESCE($2, airframe_type),
             status = COALESCE($3, status),
             notes = $4
         WHERE id = $5`,
        [name, airframe_type, status, notes, id]
      );

      // Kurangi stok sesuai daftar komponen terbaru
      for (const item of items) {
        const compRes = await client.query(
          "SELECT id, name, stock_qty, condition_status FROM components WHERE id = $1 FOR UPDATE",
          [item.component_id]
        );
        const comp = compRes.rows[0];
        if (!comp) {
          throw new Error("Komponen tidak ditemukan di katalog.");
        }
        if (comp.condition_status !== "Ready") {
          throw new Error(
            `Komponen "${comp.name}" berstatus ${comp.condition_status} dan tidak dapat dipasang ke airframe.`
          );
        }
        if (comp.stock_qty < item.qty) {
          throw new Error(
            `Stok "${comp.name}" tidak mencukupi (tersedia ${comp.stock_qty}, dibutuhkan ${item.qty}).`
          );
        }

        await client.query(
          `UPDATE components
           SET stock_qty = stock_qty - $1,
               condition_status = CASE
                 WHEN stock_qty - $1 <= 0 THEN 'Stok Kosong'
                 WHEN condition_status IN ('Stok Kosong', 'Stok Habis') THEN 'Ready'
                 ELSE condition_status
               END
           WHERE id = $2`,
          [item.qty, item.component_id]
        );
        await client.query(
          `INSERT INTO airframe_components (airframe_id, component_id, role, qty)
           VALUES ($1, $2, $3, $4)`,
          [id, item.component_id, item.role, item.qty]
        );
      }

      await client.query("COMMIT");
      return await this.getById(id);
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },

  async remove(id) {
    await ensureTables();
    const client = await pool.connect();

    try {
      await client.query("BEGIN");

      const oldItemsRes = await client.query(
        "SELECT component_id, qty FROM airframe_components WHERE airframe_id = $1",
        [id]
      );
      for (const oldItem of oldItemsRes.rows) {
        await client.query(
          `UPDATE components
           SET stock_qty = stock_qty + $1,
               condition_status = CASE
                 WHEN stock_qty + $1 <= 0 THEN 'Stok Kosong'
                 WHEN condition_status IN ('Stok Kosong', 'Stok Habis') THEN 'Ready'
                 ELSE condition_status
               END
           WHERE id = $2`,
          [oldItem.qty, oldItem.component_id]
        );
      }

      const { rowCount } = await client.query(
        "DELETE FROM airframes WHERE id = $1",
        [id]
      );

      await client.query("COMMIT");
      return rowCount > 0;
    } catch (err) {
      await client.query("ROLLBACK");
      throw err;
    } finally {
      client.release();
    }
  },
};

import { pool } from "../config/db.js";

const CATEGORY_PREFIX = {
  "Flight Controller": "FC",
  "Companion Computer": "CC",
  Telemetry: "TEL",
  Battery: "BAT",
  Frame: "FRM",
  "Motor & Propulsion": "MTR",
  ESC: "ESC",
  Propeller: "PRP",
  "GPS & Navigation": "GPS",
  "Sensor & Payload": "SNS",
  "Radio & RC": "RC",
  "Power Distribution": "PDB",
  Peripheral: "PER",
};

function normalizeStatus(stockQty, conditionStatus) {
  const qty = Math.max(0, Number(stockQty) || 0);
  if (qty <= 0) return "Stok Kosong";
  if (
    !conditionStatus ||
    conditionStatus === "Stok Kosong" ||
    conditionStatus === "Stok Habis"
  ) {
    return "Ready";
  }
  return conditionStatus;
}

export const ComponentModel = {
  async getNextSku(category, name = "") {
    const prefix =
      CATEGORY_PREFIX[category] ||
      (category || "CMP").replace(/[^A-Za-z]/g, "").toUpperCase().slice(0, 3) ||
      "CMP";

    const nameCode = String(name || "")
      .replace(/[^A-Za-z0-9]/g, "")
      .toUpperCase()
      .slice(0, 3);

    const base = nameCode ? `${prefix}-${nameCode}` : prefix;

    const { rows } = await pool.query(
      "SELECT sku FROM components WHERE sku ILIKE $1",
      [`${base}-%`]
    );

    let maxNum = 0;
    for (const row of rows) {
      const match = String(row.sku || "").trim().match(/(\d+)$/);
      if (match) {
        const num = Number.parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }

    const nextNum = Math.max(maxNum, rows.length) + 1;
    return `${base}-${String(nextNum).padStart(3, "0")}`;
  },

  async getAll(category) {
    const selectCols = `id, sku, name, category, stock_qty,
      CASE
        WHEN stock_qty <= 0 THEN 'Stok Kosong'
        WHEN condition_status IS NULL OR condition_status IN ('Stok Kosong', 'Stok Habis') THEN 'Ready'
        ELSE condition_status
      END AS condition_status,
      specifications, created_at,
      CASE
        WHEN image_url LIKE 'data:%' THEN '/api/components/' || id || '/image?v=' || substr(md5(image_url), 1, 8)
        ELSE image_url
      END AS image_url`;

    if (category) {
      const { rows } = await pool.query(
        `SELECT ${selectCols} FROM components WHERE category = $1 ORDER BY created_at DESC`,
        [category]
      );
      return rows;
    }
    const { rows } = await pool.query(
      `SELECT ${selectCols} FROM components ORDER BY created_at DESC`
    );
    return rows;
  },

  async getImageById(id) {
    const { rows } = await pool.query(
      "SELECT image_url FROM components WHERE id = $1",
      [id]
    );
    return rows[0]?.image_url || null;
  },

  async getById(id) {
    const { rows } = await pool.query(
      `SELECT id, sku, name, category, stock_qty,
        CASE
          WHEN stock_qty <= 0 THEN 'Stok Kosong'
          WHEN condition_status IS NULL OR condition_status IN ('Stok Kosong', 'Stok Habis') THEN 'Ready'
          ELSE condition_status
        END AS condition_status,
        specifications, created_at,
        CASE
          WHEN image_url LIKE 'data:%' THEN '/api/components/' || id || '/image?v=' || substr(md5(image_url), 1, 8)
          ELSE image_url
        END AS image_url
       FROM components WHERE id = $1`,
      [id]
    );
    const component = rows[0];
    if (!component) return null;

    try {
      const afRes = await pool.query(
        `SELECT a.id, a.name, a.airframe_type, a.status, ac.role, ac.qty
         FROM airframe_components ac
         JOIN airframes a ON a.id = ac.airframe_id
         WHERE ac.component_id = $1
         ORDER BY a.created_at DESC`,
        [id]
      );
      component.airframes = afRes.rows;
    } catch {
      component.airframes = [];
    }

    return component;
  },

  async create(payload) {
    const {
      sku,
      name,
      category,
      stock_qty = 0,
      condition_status = "Ready",
      specifications = null,
      image_url = null,
    } = payload;

    const normalizedQty = Math.max(0, Number(stock_qty) || 0);
    const normalizedStatus = normalizeStatus(normalizedQty, condition_status);

    const { rows } = await pool.query(
      `INSERT INTO components (sku, name, category, stock_qty, condition_status, specifications, image_url)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       RETURNING *`,
      [sku, name, category, normalizedQty, normalizedStatus, specifications, image_url]
    );
    return rows[0];
  },

  async update(id, payload) {
    const {
      sku,
      name,
      category,
      stock_qty,
      condition_status,
      specifications,
      image_url,
    } = payload;

    const normalizedQty =
      stock_qty !== undefined && stock_qty !== null
        ? Math.max(0, Number(stock_qty) || 0)
        : null;

    const safeImageUrl =
      typeof image_url === "string" &&
        /\/api\/components\/[^/]+\/image(\?.*)?$/i.test(image_url.trim())
        ? null
        : image_url;

    const { rows } = await pool.query(
      `UPDATE components
       SET sku = COALESCE($1, sku),
           name = COALESCE($2, name),
           category = COALESCE($3, category),
           stock_qty = COALESCE($4, stock_qty),
           condition_status = CASE
             WHEN COALESCE($4, stock_qty) <= 0 THEN 'Stok Kosong'
             WHEN COALESCE($5, condition_status) IN ('Stok Kosong', 'Stok Habis') THEN 'Ready'
             ELSE COALESCE($5, condition_status)
           END,
           specifications = COALESCE($6, specifications),
           image_url = COALESCE($7, image_url)
       WHERE id = $8
       RETURNING *`,
      [
        sku,
        name,
        category,
        normalizedQty,
        condition_status,
        specifications,
        safeImageUrl,
        id,
      ]
    );
    return rows[0];
  },

  async remove(id) {
    try {
      const usedRes = await pool.query(
        `SELECT DISTINCT a.id, a.name
         FROM airframe_components ac
         JOIN airframes a ON a.id = ac.airframe_id
         WHERE ac.component_id = $1
         ORDER BY a.name ASC`,
        [id]
      );
      if (usedRes.rows.length > 0) {
        const names = usedRes.rows.map((r) => r.name).join(", ");
        const err = new Error(
          `Komponen tidak dapat dihapus karena masih digunakan pada airframe: ${names}. Lepas komponen dari airframe terlebih dahulu.`
        );
        err.status = 409;
        err.airframes = usedRes.rows;
        throw err;
      }
    } catch (err) {
      if (err.status === 409) throw err;
    }

    const { rowCount } = await pool.query(
      "DELETE FROM components WHERE id = $1",
      [id]
    );
    return rowCount > 0;
  },
};
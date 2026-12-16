const db = require('../config/db');

function makeCode(text, prefix = 'ITEM') {
  const cleaned = String(text || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (cleaned || `${prefix}_${Date.now()}`).slice(0, 30);
}

function makeMaterialCode(text) {
  const cleaned = String(text || '')
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9]+/g, '_')
    .replace(/^_+|_+$/g, '');
  return (cleaned || `MAT_${Date.now()}`).slice(0, 50);
}

let colorConstraintChecked = false;
async function ensureColorCatalogConstraint() {
  if (colorConstraintChecked) return;
  try {
    await db.query(`
      ALTER TABLE colors
      DROP CONSTRAINT IF EXISTS ck_product_colors_catalog_number;
    `);
    await db.query(`
      ALTER TABLE colors
      ADD CONSTRAINT ck_product_colors_catalog_number
      CHECK (catalog_number IS NULL OR (catalog_number >= 1 AND catalog_number <= 999));
    `);
    colorConstraintChecked = true;
  } catch (err) {
    console.warn('Skip color constraint update:', err.message);
  }
}

async function fetchFullCatalogData(client = db) {
  const [productsRes, materialsRes, prodMaterialsRes, colorsRes, printConfigsRes] =
    await Promise.all([
      client.query(`
        SELECT id, code, name, description, starting_price,
               estimated_lead_days, min_grosir_qty, is_active
        FROM products
        ORDER BY id ASC
      `),
      client.query(`
        SELECT id, code, name, is_active
        FROM materials
        WHERE is_active = true
        ORDER BY name ASC
      `),
      client.query(`
        SELECT pm.product_id, m.id, m.code, m.name
        FROM product_materials pm
        JOIN materials m ON m.id = pm.material_id
        WHERE m.is_active = true
        ORDER BY m.name ASC
      `),
      client.query(`
        SELECT id, catalog_number, name, hex_code, is_active
        FROM colors
        ORDER BY COALESCE(catalog_number, 999) ASC, id ASC
      `),
      client.query(`
        SELECT ppc.id, ppc.product_id, p.name AS product_name,
               ppc.code, ppc.custom_method, ppc.name, ppc.print_details,
               ppc.is_custom_price, ppc.is_active, ppc.print_config_id
        FROM product_print_configs ppc
        JOIN products p ON p.id = ppc.product_id
        WHERE ppc.is_active = true
        ORDER BY ppc.product_id ASC, ppc.id ASC
      `),
    ]);

  const materialsByProduct = new Map();
  for (const row of prodMaterialsRes.rows) {
    if (!materialsByProduct.has(row.product_id)) {
      materialsByProduct.set(row.product_id, []);
    }
    materialsByProduct.get(row.product_id).push({
      id: row.id,
      code: row.code,
      name: row.name,
    });
  }

  const configsByProduct = new Map();
  const methodsByProduct = new Map();
  for (const cfg of printConfigsRes.rows) {
    if (!configsByProduct.has(cfg.product_id)) {
      configsByProduct.set(cfg.product_id, []);
    }
    configsByProduct.get(cfg.product_id).push(cfg);

    if (!methodsByProduct.has(cfg.product_id)) {
      methodsByProduct.set(cfg.product_id, new Set());
    }
    if (cfg.custom_method) {
      methodsByProduct.get(cfg.product_id).add(cfg.custom_method);
    }
  }

  const products = productsRes.rows.map((p) => ({
    ...p,
    starting_price: p.starting_price !== null ? Number(p.starting_price) : null,
    materials: materialsByProduct.get(p.id) || [],
    printConfigs: configsByProduct.get(p.id) || [],
    methods: Array.from(methodsByProduct.get(p.id) || []),
  }));

  return {
    products,
    materials: materialsRes.rows,
    colors: colorsRes.rows,
    printConfigs: printConfigsRes.rows,
  };
}

// GET /api/catalog
exports.getCatalog = async (req, res, next) => {
  try {
    const data = await fetchFullCatalogData(db);
    res.json(data);
  } catch (err) {
    next(err);
  }
};

// POST /api/catalog/products
exports.createProduct = async (req, res, next) => {
  const client = await db.connect();
  try {
    const {
      productType,
      materialName,
      description,
      startingPrice,
      estimatedLeadDays,
      grosirMinQty,
      defaultMethod,
    } = req.body;

    const cleanProductName = String(productType || '').trim();
    const cleanMaterialName = String(materialName || '').trim();

    if (!cleanProductName) {
      return res.status(400).json({ message: 'Jenis produk wajib diisi.' });
    }
    if (!cleanMaterialName) {
      return res.status(400).json({ message: 'Material / bahan wajib diisi.' });
    }

    await client.query('BEGIN');

    let productRes = await client.query(
      `SELECT id, code, name FROM products WHERE LOWER(name) = LOWER($1) LIMIT 1`,
      [cleanProductName]
    );

    let productId;
    if (productRes.rows.length > 0) {
      productId = productRes.rows[0].id;
      await client.query(
        `UPDATE products
         SET description = COALESCE(NULLIF($1, ''), description),
             starting_price = COALESCE($2, starting_price),
             estimated_lead_days = COALESCE($3, estimated_lead_days),
             is_active = true,
             updated_at = now()
         WHERE id = $4`,
        [
          description ? String(description).trim() : '',
          startingPrice !== '' && startingPrice !== null && startingPrice !== undefined
            ? Number(startingPrice)
            : null,
          estimatedLeadDays ? Number(estimatedLeadDays) : null,
          productId,
        ]
      );
    } else {
      let baseCode = makeCode(cleanProductName, 'PROD');
      const codeExists = await client.query(
        `SELECT 1 FROM products WHERE code = $1`,
        [baseCode]
      );
      if (codeExists.rows.length > 0) {
        baseCode = `${baseCode.slice(0, 23)}_${String(Date.now()).slice(-5)}`;
      }

      const insertProd = await client.query(
        `INSERT INTO products (
           code, name, description, starting_price, estimated_lead_days, min_grosir_qty, is_active
         )
         VALUES ($1, $2, $3, $4, $5, $6, true)
         RETURNING id`,
        [
          baseCode,
          cleanProductName,
          description ? String(description).trim() : null,
          startingPrice !== '' && startingPrice !== null && startingPrice !== undefined
            ? Number(startingPrice)
            : null,
          estimatedLeadDays ? Number(estimatedLeadDays) : 7,
          grosirMinQty ? Number(grosirMinQty) : 12,
        ]
      );
      productId = insertProd.rows[0].id;

      await client.query(
        `INSERT INTO product_colors (product_id, color_id)
         SELECT $1, id FROM colors WHERE is_active = true
         ON CONFLICT (product_id, color_id) DO NOTHING`,
        [productId]
      );
      await client.query(
        `INSERT INTO product_allowed_colors (product_id, color_id)
         SELECT $1, id FROM colors WHERE is_active = true
         ON CONFLICT (product_id, color_id) DO NOTHING`,
        [productId]
      );

      if (defaultMethod) {
        const defaultCode = 'A1';
        const defaultDetails = 'Depan saja (dada kiri/kanan)';
        const masterCfg = await client.query(
          `INSERT INTO print_configs (
             customization_code, custom_method, print_details, is_custom_price, is_active
           )
           VALUES ($1, $2, $3, false, true)
           ON CONFLICT (customization_code, custom_method, print_details)
           DO UPDATE SET is_active = true
           RETURNING id`,
          [defaultCode, defaultMethod, defaultDetails]
        );

        await client.query(
          `INSERT INTO product_print_configs (
             product_id, code, custom_method, name, print_details,
             is_custom_price, is_active, print_config_id
           )
           VALUES ($1, $2, $3, $4, $5, false, true, $6)
           ON CONFLICT (product_id, custom_method, code) DO NOTHING`,
          [
            productId,
            defaultCode,
            defaultMethod,
            `${defaultCode} — ${defaultDetails}`,
            defaultDetails,
            masterCfg.rows[0].id,
          ]
        );
      }
    }

    let materialRes = await client.query(
      `SELECT id FROM materials WHERE LOWER(name) = LOWER($1) LIMIT 1`,
      [cleanMaterialName]
    );

    let materialId;
    if (materialRes.rows.length > 0) {
      materialId = materialRes.rows[0].id;
      await client.query(`UPDATE materials SET is_active = true WHERE id = $1`, [
        materialId,
      ]);
    } else {
      let matCode = makeMaterialCode(cleanMaterialName);
      const matCodeExists = await client.query(
        `SELECT 1 FROM materials WHERE code = $1`,
        [matCode]
      );
      if (matCodeExists.rows.length > 0) {
        matCode = `${matCode.slice(0, 42)}_${String(Date.now()).slice(-6)}`;
      }

      const insertMat = await client.query(
        `INSERT INTO materials (code, name, is_active)
         VALUES ($1, $2, true)
         RETURNING id`,
        [matCode, cleanMaterialName]
      );
      materialId = insertMat.rows[0].id;
    }

    await client.query(
      `INSERT INTO product_materials (product_id, material_id)
       VALUES ($1, $2)
       ON CONFLICT (product_id, material_id) DO NOTHING`,
      [productId, materialId]
    );

    await client.query('COMMIT');

    const updatedCatalog = await fetchFullCatalogData(db);
    res.status(201).json(updatedCatalog);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// PUT /api/catalog/products/:id
exports.updateProduct = async (req, res, next) => {
  const client = await db.connect();
  try {
    const productId = Number(req.params.id);
    const {
      name,
      description,
      startingPrice,
      estimatedLeadDays,
      isActive,
      materials = [],
    } = req.body;

    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ message: 'Nama jenis produk wajib diisi.' });
    }

    await client.query('BEGIN');

    await client.query(
      `UPDATE products
       SET name = $1,
           description = $2,
           starting_price = $3,
           estimated_lead_days = $4,
           is_active = $5,
           updated_at = now()
       WHERE id = $6`,
      [
        cleanName,
        description ? String(description).trim() : null,
        startingPrice !== '' && startingPrice !== null && startingPrice !== undefined
          ? Number(startingPrice)
          : null,
        estimatedLeadDays ? Number(estimatedLeadDays) : 7,
        Boolean(isActive),
        productId,
      ]
    );

    await client.query(`DELETE FROM product_materials WHERE product_id = $1`, [
      productId,
    ]);

    for (const rawMat of materials) {
      const matName = String(rawMat || '').trim();
      if (!matName) continue;

      let matRes = await client.query(
        `SELECT id FROM materials WHERE LOWER(name) = LOWER($1) LIMIT 1`,
        [matName]
      );

      let matId;
      if (matRes.rows.length > 0) {
        matId = matRes.rows[0].id;
        await client.query(`UPDATE materials SET is_active = true WHERE id = $1`, [
          matId,
        ]);
      } else {
        let matCode = makeMaterialCode(matName);
        const dup = await client.query(
          `SELECT 1 FROM materials WHERE code = $1`,
          [matCode]
        );
        if (dup.rows.length > 0) {
          matCode = `${matCode.slice(0, 42)}_${String(Date.now()).slice(-6)}`;
        }

        const inserted = await client.query(
          `INSERT INTO materials (code, name, is_active)
           VALUES ($1, $2, true)
           RETURNING id`,
          [matCode, matName]
        );
        matId = inserted.rows[0].id;
      }

      await client.query(
        `INSERT INTO product_materials (product_id, material_id)
         VALUES ($1, $2)
         ON CONFLICT (product_id, material_id) DO NOTHING`,
        [productId, matId]
      );
    }

    await client.query('COMMIT');

    const updatedCatalog = await fetchFullCatalogData(db);
    res.json(updatedCatalog);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// DELETE /api/catalog/products/:id
exports.deleteProduct = async (req, res, next) => {
  const client = await db.connect();
  try {
    const productId = Number(req.params.id);
    if (!Number.isInteger(productId) || productId <= 0) {
      return res.status(400).json({ message: 'ID produk tidak valid.' });
    }

    await client.query('BEGIN');

    await client.query(`DELETE FROM product_materials WHERE product_id = $1`, [
      productId,
    ]);
    await client.query(`DELETE FROM product_colors WHERE product_id = $1`, [
      productId,
    ]);
    await client.query(`DELETE FROM product_allowed_colors WHERE product_id = $1`, [
      productId,
    ]);
    await client.query(`DELETE FROM product_print_configs WHERE product_id = $1`, [
      productId,
    ]);

    const deleted = await client.query(
      `DELETE FROM products WHERE id = $1 RETURNING id`,
      [productId]
    );

    if (deleted.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Produk tidak ditemukan.' });
    }

    await client.query('COMMIT');

    const updatedCatalog = await fetchFullCatalogData(db);
    res.json(updatedCatalog);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23503') {
      return res.status(400).json({
        message:
          'Produk tidak dapat dihapus karena sudah digunakan pada data pesanan atau aturan harga. Silakan ubah statusnya menjadi Nonaktif.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
};

// POST /api/catalog/products/:productId/print-configs
exports.addPrintConfig = async (req, res, next) => {
  const client = await db.connect();
  try {
    const productId = Number(req.params.productId);
    const { code, customMethod, printDetails, isCustomPrice = false } = req.body;

    const cleanCode = String(code || '').trim();
    const cleanMethod = String(customMethod || 'Sablon DTF').trim();
    const cleanDetails = String(printDetails || '').trim();

    if (!cleanCode || !cleanDetails) {
      return res
        .status(400)
        .json({ message: 'Kode posisi dan keterangan area cetak wajib diisi.' });
    }

    await client.query('BEGIN');

    const masterRes = await client.query(
      `INSERT INTO print_configs (
         customization_code, custom_method, print_details, is_custom_price, is_active
       )
       VALUES ($1, $2, $3, $4, true)
       ON CONFLICT (customization_code, custom_method, print_details)
       DO UPDATE SET is_active = true
       RETURNING id`,
      [cleanCode, cleanMethod, cleanDetails, Boolean(isCustomPrice)]
    );

    const printConfigId = masterRes.rows[0].id;
    const displayName = `${cleanCode} — ${cleanDetails}`;

    await client.query(
      `INSERT INTO product_print_configs (
         product_id, code, custom_method, name, print_details,
         is_custom_price, is_active, print_config_id
       )
       VALUES ($1, $2, $3, $4, $5, $6, true, $7)
       ON CONFLICT (product_id, custom_method, code)
       DO UPDATE SET
         name = EXCLUDED.name,
         print_details = EXCLUDED.print_details,
         is_active = true,
         print_config_id = EXCLUDED.print_config_id,
         updated_at = now()`,
      [
        productId,
        cleanCode,
        cleanMethod,
        displayName,
        cleanDetails,
        Boolean(isCustomPrice),
        printConfigId,
      ]
    );

    await client.query('COMMIT');

    const updatedCatalog = await fetchFullCatalogData(db);
    res.status(201).json(updatedCatalog);
  } catch (err) {
    await client.query('ROLLBACK');
    next(err);
  } finally {
    client.release();
  }
};

// POST /api/catalog/colors
exports.saveColor = async (req, res, next) => {
  try {
    await ensureColorCatalogConstraint();

    const { id, name, hexCode, catalogNumber, isActive = true } = req.body;
    const cleanName = String(name || '').trim();

    if (!cleanName) {
      return res.status(400).json({ message: 'Nama warna wajib diisi.' });
    }

    const validHex =
      hexCode && /^#[0-9A-Fa-f]{6}$/.test(String(hexCode).trim())
        ? String(hexCode).trim().toUpperCase()
        : null;

    const validNum =
      catalogNumber !== '' && catalogNumber !== null && catalogNumber !== undefined
        ? Number(catalogNumber)
        : null;

    if (validNum !== null && (!Number.isInteger(validNum) || validNum < 1)) {
      return res
        .status(400)
        .json({ message: 'Nomor katalog warna harus berupa angka bulat positif.' });
    }

    if (id) {
      await db.query(
        `UPDATE colors
         SET name = $1,
             hex_code = $2,
             catalog_number = $3,
             is_active = $4,
             updated_at = now()
         WHERE id = $5`,
        [cleanName, validHex, validNum, Boolean(isActive), Number(id)]
      );
    } else {
      await db.query(
        `INSERT INTO colors (catalog_number, name, hex_code, is_active)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (name)
         DO UPDATE SET
           hex_code = COALESCE(EXCLUDED.hex_code, colors.hex_code),
           catalog_number = COALESCE(EXCLUDED.catalog_number, colors.catalog_number),
           is_active = EXCLUDED.is_active,
           updated_at = now()`,
        [validNum, cleanName, validHex, Boolean(isActive)]
      );
    }

    const updatedCatalog = await fetchFullCatalogData(db);
    res.json(updatedCatalog);
  } catch (err) {
    if (err.code === '23514' || err.code === '23505') {
      return res.status(400).json({
        message: `Gagal menyimpan warna: ${err.detail || err.message}`,
      });
    }
    next(err);
  }
};

// DELETE /api/catalog/colors/:id
exports.deleteColor = async (req, res, next) => {
  const client = await db.connect();
  try {
    const colorId = Number(req.params.id);
    if (!Number.isInteger(colorId) || colorId <= 0) {
      return res.status(400).json({ message: 'ID warna tidak valid.' });
    }

    await client.query('BEGIN');

    await client.query(`DELETE FROM product_colors WHERE color_id = $1`, [
      colorId,
    ]);
    await client.query(`DELETE FROM product_allowed_colors WHERE color_id = $1`, [
      colorId,
    ]);

    const deleted = await client.query(
      `DELETE FROM colors WHERE id = $1 RETURNING id`,
      [colorId]
    );

    if (deleted.rows.length === 0) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Warna tidak ditemukan.' });
    }

    await client.query('COMMIT');

    const updatedCatalog = await fetchFullCatalogData(db);
    res.json(updatedCatalog);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23503') {
      return res.status(400).json({
        message:
          'Warna tidak dapat dihapus karena sudah digunakan pada riwayat pesanan. Silakan ubah statusnya menjadi Nonaktif.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
};
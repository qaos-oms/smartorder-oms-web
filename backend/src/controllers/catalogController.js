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
      DO $$
      DECLARE r RECORD;
      BEGIN
        FOR r IN
          SELECT conname
          FROM pg_constraint
          WHERE conrelid = 'colors'::regclass
            AND contype = 'c'
        LOOP
          EXECUTE 'ALTER TABLE colors DROP CONSTRAINT ' || quote_ident(r.conname);
        END LOOP;
      END $$;
    `);
    await db.query(`
      ALTER TABLE colors
      ADD CONSTRAINT colors_catalog_number_check
      CHECK (catalog_number IS NULL OR (catalog_number >= 1 AND catalog_number <= 999));
    `);
    colorConstraintChecked = true;
  } catch (err) {
    console.warn('Skip color constraint update:', err.message);
  }
}

async function fetchFullCatalogData(client = db) {
  const [
    productsRes,
    materialsRes,
    prodMaterialsRes,
    prodSleevesRes,
    colorsRes,
    printConfigsRes,
    sizeRows,
    sleeveRows,
    availableSizesRes,
    priceRulesRes,
  ] = await Promise.all([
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
      SELECT DISTINCT pas.product_id, st.name AS sleeve_name
      FROM product_available_sizes pas
      JOIN sleeve_types st ON st.id = pas.sleeve_type_id
      ORDER BY pas.product_id ASC, st.name ASC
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
    client.query(`SELECT id, code, sort_order FROM sizes ORDER BY sort_order, code`),
    client.query(`SELECT id, name FROM sleeve_types WHERE is_active = true ORDER BY name`),
    client.query(`SELECT product_id, material_id, sleeve_type_id, size_id FROM product_available_sizes`),
    client.query(`SELECT product_id, material_id, sleeve_type_id, size_id, print_config_id, price_tier, selling_price FROM product_price_rules`),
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

  const sleevesByProduct = new Map();
  for (const row of prodSleevesRes.rows) {
    if (!sleevesByProduct.has(row.product_id)) {
      sleevesByProduct.set(row.product_id, []);
    }
    sleevesByProduct.get(row.product_id).push(row.sleeve_name);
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
    sleeveTypes: sleevesByProduct.get(p.id) || [],
    printConfigs: configsByProduct.get(p.id) || [],
    methods: Array.from(methodsByProduct.get(p.id) || []),
  }));

  return {
    products,
    materials: materialsRes.rows,
    colors: colorsRes.rows,
    printConfigs: printConfigsRes.rows,
    sizes: sizeRows.rows,
    sleeveTypes: sleeveRows.rows,
    availableSizes: availableSizesRes.rows,
    priceRules: priceRulesRes.rows,
  };
}

async function syncProductSleeves(client, productId, materialIds, sleeveTypes = []) {
  const cleanSleeves = Array.isArray(sleeveTypes)
    ? sleeveTypes.map((s) => String(s || '').trim()).filter(Boolean)
    : [];

  const targetSleeves = cleanSleeves.length > 0 ? cleanSleeves : ['None'];
  const sleeveIds = [];

  for (const sleeveName of targetSleeves) {
    const existingSleeve = await client.query(
      `SELECT id FROM sleeve_types WHERE LOWER(name) = LOWER($1) LIMIT 1`,
      [sleeveName]
    );
    if (existingSleeve.rows.length > 0) {
      sleeveIds.push(existingSleeve.rows[0].id);
    } else {
      const insertedSleeve = await client.query(
        `INSERT INTO sleeve_types (name) VALUES ($1) RETURNING id`,
        [sleeveName]
      );
      sleeveIds.push(insertedSleeve.rows[0].id);
    }
  }

  const defaultSizeCodes =
    targetSleeves.length === 1 && targetSleeves[0] === 'None'
      ? ['All Size']
      : ['S', 'M', 'L', 'XL', '2XL', '3XL'];

  const sizeIds = [];
  for (let idx = 0; idx < defaultSizeCodes.length; idx++) {
    const code = defaultSizeCodes[idx];
    const szRes = await client.query(
      `INSERT INTO sizes (code, sort_order)
       VALUES ($1, $2)
       ON CONFLICT (code) DO UPDATE SET code = EXCLUDED.code
       RETURNING id`,
      [code, idx + 1]
    );
    sizeIds.push(szRes.rows[0].id);
  }

  for (const matId of materialIds) {
    for (const sleeveId of sleeveIds) {
      for (const sizeId of sizeIds) {
        await client.query(
          `INSERT INTO product_available_sizes (product_id, material_id, sleeve_type_id, size_id)
           VALUES ($1, $2, $3, $4)
           ON CONFLICT DO NOTHING`,
          [productId, matId, sleeveId, sizeId]
        );
      }
    }
  }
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
      materials = [],
      sleeveTypes = [],
      description,
      startingPrice,
      estimatedLeadDays,
      grosirMinQty,
      defaultMethod,
    } = req.body;

    const cleanProductName = String(productType || '').trim();
    const rawMaterialsList =
      Array.isArray(materials) && materials.length > 0
        ? materials
        : materialName
        ? [materialName]
        : [];
    const cleanMaterials = Array.from(
      new Set(rawMaterialsList.map((m) => String(m || '').trim()).filter(Boolean))
    );

    if (!cleanProductName) {
      return res.status(400).json({ message: 'Jenis produk wajib diisi.' });
    }
    if (cleanMaterials.length === 0) {
      return res.status(400).json({ message: 'Minimal satu material / bahan wajib diisi.' });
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

    const savedMaterialIds = [];
    for (const matName of cleanMaterials) {
      let materialRes = await client.query(
        `SELECT id FROM materials WHERE LOWER(name) = LOWER($1) LIMIT 1`,
        [matName]
      );

      let materialId;
      if (materialRes.rows.length > 0) {
        materialId = materialRes.rows[0].id;
        await client.query(`UPDATE materials SET is_active = true WHERE id = $1`, [
          materialId,
        ]);
      } else {
        let matCode = makeMaterialCode(matName);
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
          [matCode, matName]
        );
        materialId = insertMat.rows[0].id;
      }

      savedMaterialIds.push(materialId);

      await client.query(
        `INSERT INTO product_materials (product_id, material_id)
         VALUES ($1, $2)
         ON CONFLICT (product_id, material_id) DO NOTHING`,
        [productId, materialId]
      );
    }

    await syncProductSleeves(client, productId, savedMaterialIds, sleeveTypes);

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
      availableSizes,
      priceRules,
    } = req.body;

    const cleanName = String(name || '').trim();
    if (!cleanName) {
      return res.status(400).json({ message: 'Nama jenis produk wajib diisi.' });
    }

    await client.query('BEGIN');

    const existingProduct = await client.query(`SELECT id FROM products WHERE id = $1`, [productId]);
    if (!existingProduct.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Produk tidak ditemukan.' });
    }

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

    const savedMaterialIds = [];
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

      savedMaterialIds.push(matId);

      await client.query(
        `INSERT INTO product_materials (product_id, material_id)
         VALUES ($1, $2)
         ON CONFLICT (product_id, material_id) DO NOTHING`,
        [productId, matId]
      );
    }

    if (Array.isArray(availableSizes) || Array.isArray(priceRules)) {
      const materialIds = new Map();
      const getMaterialId = async (materialName) => {
        const key = String(materialName || '').trim().toLowerCase();
        if (!key) throw new Error('Material pada ukuran dan harga wajib diisi.');
        if (materialIds.has(key)) return materialIds.get(key);
        const found = await client.query(
          `SELECT id FROM materials WHERE LOWER(name) = LOWER($1) AND is_active = true LIMIT 1`,
          [String(materialName).trim()]
        );
        if (!found.rows.length) throw new Error(`Material "${materialName}" belum terdaftar pada produk.`);
        materialIds.set(key, found.rows[0].id);
        return found.rows[0].id;
      };

      if (Array.isArray(availableSizes)) {
        await client.query(`DELETE FROM product_available_sizes WHERE product_id = $1`, [productId]);
        for (const row of availableSizes) {
          const materialId = await getMaterialId(row.materialName);
          await client.query(
            `INSERT INTO product_available_sizes (product_id, material_id, sleeve_type_id, size_id)
             VALUES ($1, $2, $3, $4)
             ON CONFLICT DO NOTHING`,
            [productId, materialId, row.sleeveTypeId, row.sizeId]
          );
        }
      }

      if (Array.isArray(priceRules)) {
        await client.query(`DELETE FROM product_price_rules WHERE product_id = $1`, [productId]);
        const configs = await client.query(
          `SELECT id, print_config_id FROM product_print_configs WHERE product_id = $1 AND is_active = true`,
          [productId]
        );
        for (const row of priceRules) {
          const materialId = await getMaterialId(row.materialName);
          const material = await client.query(`SELECT name FROM materials WHERE id = $1`, [materialId]);
          const sleeve = row.sleeveTypeId == null
            ? null
            : (await client.query(`SELECT name FROM sleeve_types WHERE id = $1 AND is_active = true`, [row.sleeveTypeId])).rows[0];
          const size = (await client.query(`SELECT code FROM sizes WHERE id = $1`, [row.sizeId])).rows[0];
          if (!size || (row.sleeveTypeId != null && !sleeve)) {
            throw new Error('Ukuran atau tipe lengan tidak ditemukan.');
          }
          const config = configs.rows.find((item) => item.print_config_id === row.printConfigId);
          if (row.printConfigId != null && !config) {
            throw new Error('Konfigurasi cetak untuk harga tidak ditemukan pada produk.');
          }
          if (row.printConfigId == null && configs.rows.length) {
            throw new Error('Setiap harga harus terhubung ke konfigurasi cetak atau bordir.');
          }
          const configRows = config ? [config] : [{ id: null, print_config_id: null }];
          for (const cfg of configRows) {
            for (const [tier, amount] of [['SATUAN', row.unitPrice], ['GROSIR', row.wholesalePrice]]) {
              await client.query(
                `INSERT INTO product_price_rules (
                   product_id, legacy_print_config_id, material_code, sleeve_type, size_code,
                   price_tier, selling_price, material_id, sleeve_type_id, size_id, print_config_id
                 ) VALUES ($1, $2, $3, 'NA', $4, $5, $6, $7, $8, $9, $10)`,
                [productId, cfg.id, material.rows[0].name, size.code, tier, amount,
                  materialId, row.sleeveTypeId, row.sizeId, cfg.print_config_id]
              );
            }
          }
        }
      }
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
    await client.query(`DELETE FROM product_available_sizes WHERE product_id = $1`, [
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

// DELETE /api/catalog/products/:productId/print-configs/:printConfigId
exports.deletePrintConfig = async (req, res, next) => {
  const productId = Number(req.params.productId);
  const printConfigId = Number(req.params.printConfigId);
  if (!Number.isInteger(productId) || productId < 1 || !Number.isInteger(printConfigId) || printConfigId < 1) {
    return res.status(400).json({ message: 'ID produk atau konfigurasi cetak tidak valid.' });
  }

  const client = await db.connect();
  try {
    await client.query('BEGIN');
    const configRes = await client.query(
      `SELECT id FROM product_print_configs
       WHERE product_id = $1 AND print_config_id = $2
       FOR UPDATE`,
      [productId, printConfigId]
    );
    if (!configRes.rows.length) {
      await client.query('ROLLBACK');
      return res.status(404).json({ message: 'Konfigurasi cetak tidak ditemukan pada produk ini.' });
    }

    const productConfigId = configRes.rows[0].id;
    await client.query(
      `DELETE FROM product_price_rules
       WHERE product_id = $1
         AND (print_config_id = $2 OR legacy_print_config_id = $3)`,
      [productId, printConfigId, productConfigId]
    );
    await client.query(
      `DELETE FROM product_print_configs WHERE id = $1`,
      [productConfigId]
    );

    await client.query('COMMIT');
    const updatedCatalog = await fetchFullCatalogData(db);
    return res.json(updatedCatalog);
  } catch (err) {
    await client.query('ROLLBACK');
    return next(err);
  } finally {
    client.release();
  }
};

// POST /api/catalog/colors
exports.saveColor = async (req, res, next) => {
  const client = await db.connect();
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

    await client.query('BEGIN');

    let savedColorId;
    if (id) {
      const updated = await client.query(
        `UPDATE colors
         SET name = $1,
             hex_code = $2,
             catalog_number = $3,
             is_active = $4,
             updated_at = now()
         WHERE id = $5
         RETURNING id`,
        [cleanName, validHex, validNum, Boolean(isActive), Number(id)]
      );
      savedColorId = updated.rows[0]?.id || Number(id);
    } else {
      const inserted = await client.query(
        `INSERT INTO colors (catalog_number, name, hex_code, is_active)
         VALUES ($1, $2, $3, $4)
         ON CONFLICT (name)
         DO UPDATE SET
           hex_code = COALESCE(EXCLUDED.hex_code, colors.hex_code),
           catalog_number = COALESCE(EXCLUDED.catalog_number, colors.catalog_number),
           is_active = EXCLUDED.is_active,
           updated_at = now()
         RETURNING id`,
        [validNum, cleanName, validHex, Boolean(isActive)]
      );
      savedColorId = inserted.rows[0].id;
    }

    if (Boolean(isActive)) {
      await client.query(
        `INSERT INTO product_colors (product_id, color_id)
         SELECT id, $1 FROM products WHERE is_active = true
         ON CONFLICT (product_id, color_id) DO NOTHING`,
        [savedColorId]
      );
      await client.query(
        `INSERT INTO product_allowed_colors (product_id, color_id)
         SELECT id, $1 FROM products WHERE is_active = true
         ON CONFLICT (product_id, color_id) DO NOTHING`,
        [savedColorId]
      );
    } else {
      await client.query(`DELETE FROM product_colors WHERE color_id = $1`, [
        savedColorId,
      ]);
      await client.query(
        `DELETE FROM product_allowed_colors WHERE color_id = $1`,
        [savedColorId]
      );
    }

    await client.query('COMMIT');

    const updatedCatalog = await fetchFullCatalogData(db);
    res.json(updatedCatalog);
  } catch (err) {
    await client.query('ROLLBACK');
    if (err.code === '23514' || err.code === '23505') {
      return res.status(400).json({
        message: `Gagal menyimpan warna: ${err.detail || err.message}`,
      });
    }
    next(err);
  } finally {
    client.release();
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
    const isForeignKeyError =
      err.code === '23503' ||
      err.cause?.code === '23503' ||
      /foreign key constraint|order_items_color_id_fkey/i.test(err.message || '');

    if (isForeignKeyError) {
      return res.status(409).json({
        message:
          'Warna tidak dapat dihapus karena sudah digunakan pada riwayat pesanan. Silakan ubah statusnya menjadi Nonaktif.',
      });
    }
    next(err);
  } finally {
    client.release();
  }
};
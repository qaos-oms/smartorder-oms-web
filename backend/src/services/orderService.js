const pool = require("../config/db");

function parseDateInputToIso(dateStr) {
  if (!dateStr) return null;
  const value = String(dateStr).trim();
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : null;
}

function parseFlexibleDateInputToIso(dateStr) {
  if (!dateStr) return null;
  const trimmed = String(dateStr).trim();
  if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
    return trimmed;
  }
  const months = {
    jan: "01",
    feb: "02",
    mar: "03",
    apr: "04",
    mei: "05",
    may: "05",
    jun: "06",
    jul: "07",
    agt: "08",
    agu: "08",
    aug: "08",
    sep: "09",
    okt: "10",
    oct: "10",
    nov: "11",
    des: "12",
    dec: "12",
  };
  const parts = trimmed.split(/\s+/);
  if (parts.length === 3) {
    const day = parts[0].padStart(2, "0");
    const month = months[parts[1].toLowerCase().slice(0, 3)];
    const year = parts[2];
    if (month && /^\d{4}$/.test(year)) {
      return `${year}-${month}-${day}`;
    }
  }
  const parsed = new Date(trimmed);
  if (!Number.isNaN(parsed.getTime())) {
    return parsed.toISOString().slice(0, 10);
  }
  return null;
}
async function getOrderCatalog() {
  try {
  const [productsRes, printConfigsRes, colorsRes, sleevesRes, methodsRes,
    materialsRes, availableSizesRes, priceRulesRes, productColorsRes, sleeveCatalogRes, sizesRes] =
      await Promise.all([
        pool.query(
          `SELECT id, code, name, min_grosir_qty FROM products WHERE is_active = true ORDER BY id ASC`
        ),
        pool.query(
          `SELECT ppc.print_config_id AS id, ppc.id AS product_product_config_id,
                  p.name AS product_name, p.code AS product_code,
                  pc.customization_code AS code, pc.custom_method,
                  pc.print_details AS name, pc.print_details
           FROM product_print_configs ppc
           JOIN products p ON p.id = ppc.product_id
           JOIN print_configs pc ON pc.id = ppc.print_config_id
           WHERE ppc.is_active = true AND pc.is_active = true
           ORDER BY ppc.id ASC`
        ),
        pool.query(
          `SELECT id, catalog_number, name, hex_code
           FROM colors
           WHERE is_active = true
           ORDER BY catalog_number ASC NULLS LAST, id ASC`
        ),
        pool.query(
          `SELECT DISTINCT st.name AS sleeve_type FROM product_price_rules pr
           JOIN sleeve_types st ON st.id = pr.sleeve_type_id`
        ),
        pool.query(
          `SELECT DISTINCT custom_method FROM print_configs WHERE custom_method IS NOT NULL`
        ),
        pool.query(
          `SELECT m.id, m.code, m.name, pm.product_id
           FROM materials m JOIN product_materials pm ON pm.material_id = m.id
           WHERE m.is_active = true ORDER BY m.name, pm.product_id`
        ),
        pool.query(
          `SELECT pas.product_id, pas.material_id, pas.sleeve_type_id,
                  st.name AS sleeve_type, pas.size_id, s.code AS size_code, s.sort_order
           FROM product_available_sizes pas
           JOIN sizes s ON s.id = pas.size_id
           LEFT JOIN sleeve_types st ON st.id = pas.sleeve_type_id
           ORDER BY pas.product_id, pas.material_id, st.name NULLS FIRST, s.sort_order, s.code`
        ),
        pool.query(
          `SELECT id, product_id, material_id, sleeve_type_id, size_id,
                  print_config_id, price_tier, selling_price
           FROM product_price_rules ORDER BY product_id, material_id, size_id, price_tier`
        ),
        pool.query(
          `SELECT product_id, color_id FROM product_colors ORDER BY product_id, color_id`
        ),
        pool.query(`SELECT id, name FROM sleeve_types WHERE is_active = true ORDER BY name`),
        pool.query(`SELECT id, code, sort_order FROM sizes ORDER BY sort_order, code`),
      ]);

    const dbSleeves = sleevesRes.rows.map((r) => r.sleeve_type);
    const allSleeves = Array.from(
      new Set([
        ...dbSleeves,
        "Short Sleeve",
        "Short Sleeve Anak",
        "Short Sleeve Oversize",
        "Short Sleeve Slimfit",
        "Long Sleeve",
        "Long Sleeve Anak",
        "Rib Long Sleeve",
        "Raglan Long Sleeve",
        "Raglan Short Sleeve",
        "Raglan 3/4",
        "None",
        "lainnya",
      ])
    );

    const dbMethods = methodsRes.rows.map((r) => r.custom_method);
    const allMethods = Array.from(
      new Set([
        ...dbMethods,
        "Sablon DTF",
        "Sablon UV",
        "Sablon Polyflex Glow in The Dark",
        "Sablon Polyflex Bludru",
        "Sablon Polyflex Metallic",
        "Bordir Komputer",
        "lainnya",
      ])
    );

    return {
      products: productsRes.rows,
      printConfigs: printConfigsRes.rows,
      colors: colorsRes.rows,
      sleeveTypes: allSleeves,
      customizationTypes: allMethods,
      materials: materialsRes.rows,
      availableSizes: availableSizesRes.rows,
      priceRules: priceRulesRes.rows,
      productColors: productColorsRes.rows,
      sleeveCatalog: sleeveCatalogRes.rows,
      sizes: sizesRes.rows,
    };
  } catch (err) {
    console.error("Error getOrderCatalog:", err);
    throw err;
  }
};

// GET /api/orders

function parseItemQuantities(item) {
  const counts = new Map();
  const addQty = (rawCode, rawQty) => {
    const code = String(rawCode || "").trim();
    const qty = Number(rawQty) || 0;
    if (code && qty > 0) {
      counts.set(code, (counts.get(code) || 0) + qty);
    }
  };

  if (item?.quantities && typeof item.quantities === "object") {
    for (const [code, qty] of Object.entries(item.quantities)) {
      addQty(code, qty);
    }
  } else if (item?.size_breakdown && typeof item.size_breakdown === "object") {
    for (const [code, info] of Object.entries(item.size_breakdown)) {
      const qty = typeof info === "object" && info !== null ? info.qty : info;
      addQty(code, qty);
    }
  } else if (item?.sizes) {
    for (const part of String(item.sizes).split(",")) {
      const match = part.trim().match(/^([A-Za-z0-9\s]+?)\s*\((\d+)\)$/);
      if (match) addQty(match[1], match[2]);
    }
  }

  return Array.from(counts.entries());
}

function buildCustomPrintNotes(item, printCode, fallbackNotes = null) {
  const method = String(item.custom_method || item.method || "").trim();
  const customPos = String(item.customPosition || item.print_details || "").trim();
  const baseSegments = String(item.custom_print_notes || fallbackNotes || "")
    .split("|")
    .map((s) => s.trim())
    .filter(
      (s) =>
        s &&
        !s.toLowerCase().startsWith("metode:") &&
        !s.toLowerCase().startsWith("posisi kustom:")
    );

  const noteParts = [];
  if (method) noteParts.push(`Metode: ${method}`);
  if (printCode === "A.custom" && customPos) {
    noteParts.push(`Posisi Kustom: ${customPos}`);
  }
  const merged = [...noteParts, ...baseSegments];
  return merged.length > 0 ? merged.join(" | ") : null;
}

async function resolveItemColorId(client, item, fallbackColorId = null) {
  if (item.color_id !== undefined) {
    return item.color_id ? Number(item.color_id) : null;
  }
  const colorName = String(item.color_name || item.color || "").trim();
  if (colorName) {
    const foundColor = await client.query(
      "SELECT id FROM colors WHERE LOWER(name) = LOWER($1) LIMIT 1",
      [colorName]
    );
    if (foundColor.rows.length) return foundColor.rows[0].id;
  }
  return fallbackColorId;
}

async function resolveNoneSleeveIdForProduct(client, productId, materialId) {
  if (productId && materialId) {
    const pasNoneRes = await client.query(
      `SELECT pas.sleeve_type_id
       FROM product_available_sizes pas
       LEFT JOIN sleeve_types st ON st.id = pas.sleeve_type_id
       WHERE pas.product_id = $1 AND pas.material_id = $2
         AND (pas.sleeve_type_id IS NULL OR LOWER(st.name) IN ('none', 'na'))
       ORDER BY pas.sleeve_type_id NULLS LAST
       LIMIT 1`,
      [productId, materialId]
    );
    if (pasNoneRes.rows.length) {
      return pasNoneRes.rows[0].sleeve_type_id;
    }
  }
  const noneRes = await client.query(
    `SELECT id FROM sleeve_types WHERE LOWER(name) = 'none' LIMIT 1`
  );
  return noneRes.rows.length ? noneRes.rows[0].id : null;
}

async function resolveItemSleeveId(client, item, productId, materialId, fallbackSleeveId = null) {
  if (item.sleeve_type_id !== undefined) {
    if (!item.sleeve_type_id || item.sleeve_type_id === "none") {
      return resolveNoneSleeveIdForProduct(client, productId, materialId);
    }
    return Number(item.sleeve_type_id);
  }
  const sleeveName = String(item.sleeve_type || item.sleeveType || item.sleeve || "").trim();
  if (sleeveName) {
    if (sleeveName.toLowerCase() === "none") {
      return resolveNoneSleeveIdForProduct(client, productId, materialId);
    }
    const foundSleeve = await client.query(
      "SELECT id FROM sleeve_types WHERE LOWER(name) = LOWER($1) LIMIT 1",
      [sleeveName]
    );
    if (foundSleeve.rows.length) return foundSleeve.rows[0].id;
  }
  return fallbackSleeveId;
}

async function resolveItemPrintConfig(client, item, productId, fallbackConfigId = null) {
  let printConfigId =
    item.print_config_id !== undefined
      ? item.print_config_id
        ? Number(item.print_config_id)
        : null
      : fallbackConfigId;

  const printCode = String(item.print_code || item.printPosition || item.print_position || "").trim();
  if (!printConfigId && printCode && productId) {
    const method = String(item.custom_method || item.method || "").trim();
    const foundCfg = await client.query(
      `SELECT ppc.print_config_id AS id, cfg.customization_code
       FROM product_print_configs ppc
       JOIN print_configs cfg ON cfg.id = ppc.print_config_id
       WHERE ppc.product_id = $1
         AND LOWER(cfg.customization_code) = LOWER($2)
         AND ($3 = '' OR LOWER(cfg.custom_method) = LOWER($3))
       LIMIT 1`,
      [productId, printCode, method]
    );
    if (foundCfg.rows.length) {
      printConfigId = foundCfg.rows[0].id;
    }
  }

  let resolvedCode = printCode;
  if (printConfigId && !resolvedCode) {
    const cfgRes = await client.query(
      `SELECT customization_code FROM print_configs WHERE id = $1 LIMIT 1`,
      [printConfigId]
    );
    if (cfgRes.rows.length) resolvedCode = cfgRes.rows[0].customization_code;
  }

  return { printConfigId, printCode: resolvedCode || null };
}

function buildExistingLineKey(productId, materialId, colorId, sleeveTypeId, printConfigId, sizeId) {
  return [
    productId || 0,
    materialId || 0,
    colorId || 0,
    sleeveTypeId || 0,
    printConfigId || 0,
    sizeId || 0,
  ].join(":");
}

function getPredictionItemsSignature(items) {
  const quantities = new Map();
  for (const item of items) {
    const productId = item.productId ?? item.product_id;
    const materialId = item.materialId ?? item.material_id;
    const sleeveTypeId = item.sleeveTypeId ?? item.sleeve_type_id ?? null;
    const printConfigId = item.printConfigId ?? item.print_config_id ?? null;
    const lines = item.preparedLines || [item];
    for (const line of lines) {
      const sizeId = line.sizeId ?? line.size_id;
      const quantity = Number(line.quantity ?? line.qty) || 0;
      const key = JSON.stringify([productId, materialId, sleeveTypeId, printConfigId, sizeId]);
      quantities.set(key, (quantities.get(key) || 0) + quantity);
    }
  }
  return JSON.stringify([...quantities.entries()].sort(([left], [right]) => left.localeCompare(right)));
}

async function prepareOrderItems(client, items, options = {}) {
  const { requireActiveProduct = true, existingRows = [] } = options;
  const existingByKey = new Map();
  const existingPairSet = new Set();
  const existingColorSet = new Set();

  for (const row of existingRows) {
    existingPairSet.add(`${row.product_id}:${row.material_id}`);
    if (row.color_id) existingColorSet.add(`${row.product_id}:${row.color_id}`);
    existingByKey.set(
      buildExistingLineKey(
        row.product_id,
        row.material_id,
        row.color_id,
        row.sleeve_type_id,
        row.print_config_id,
        row.size_id
      ),
      row
    );
  }

  let subtotal = 0;
  const preparedItems = [];

  for (const [itemIndex, item] of items.entries()) {
    const productId = Number(item.product_id);
    const materialId = Number(item.material_id);
    const quantities = parseItemQuantities(item);
    const totalQuantity = quantities.reduce((sum, [, qty]) => sum + Number(qty), 0);

    if (!productId || !materialId || !totalQuantity) {
      throw Object.assign(
        new Error(`Lengkapi produk, bahan, dan kuantitas pada item ${itemIndex + 1}.`),
        { status: 400 }
      );
    }

    const isExistingPair = existingPairSet.has(`${productId}:${materialId}`);
    const productRes = await client.query(
      `SELECT p.min_grosir_qty, p.name AS product_name
       FROM products p
       JOIN product_materials pm ON pm.product_id = p.id AND pm.material_id = $2
       WHERE p.id = $1 ${requireActiveProduct && !isExistingPair ? "AND p.is_active = true" : ""}`,
      [productId, materialId]
    );
    if (productRes.rows.length === 0) {
      throw Object.assign(
        new Error(`Produk atau bahan pada item ${itemIndex + 1} tidak tersedia.`),
        { status: 400 }
      );
    }

    const colorId = await resolveItemColorId(client, item, null);
    if (colorId && !existingColorSet.has(`${productId}:${colorId}`)) {
      const colorRes = await client.query(
        `SELECT 1 FROM product_colors WHERE product_id = $1 AND color_id = $2`,
        [productId, colorId]
      );
      if (colorRes.rows.length === 0) {
        throw Object.assign(
          new Error(`Warna pada item ${itemIndex + 1} tidak tersedia untuk produk ini.`),
          { status: 400 }
        );
      }
    }

    const sleeveTypeId = await resolveItemSleeveId(
      client,
      item,
      productId,
      materialId,
      null
    );
    const { printConfigId, printCode } = await resolveItemPrintConfig(
      client,
      item,
      productId,
      null
    );

    if (printConfigId) {
      const configRes = await client.query(
        `SELECT 1 FROM product_print_configs
         WHERE product_id = $1 AND print_config_id = $2 AND is_active = true`,
        [productId, printConfigId]
      );
      if (configRes.rows.length === 0) {
        throw Object.assign(
          new Error(`Metode cetak item ${itemIndex + 1} tidak sesuai dengan produk.`),
          { status: 400 }
        );
      }
    }

    const priceTier =
      totalQuantity >= Number(productRes.rows[0].min_grosir_qty) ? "GROSIR" : "SATUAN";
    const manualPrice =
      item.manual_unit_price !== "" && item.manual_unit_price != null
        ? Number(item.manual_unit_price)
        : null;
    const overrideReason = String(item.price_override_reason || "").trim();
    if (
      manualPrice !== null &&
      (!Number.isFinite(manualPrice) || manualPrice < 0 || !overrideReason)
    ) {
      throw Object.assign(
        new Error(`Harga manual dan alasan perubahan wajib valid pada item ${itemIndex + 1}.`),
        { status: 400 }
      );
    }

    const customPrintNotes = buildCustomPrintNotes(item, printCode);
    const preparedLines = [];

    for (const [sizeCode, qty] of quantities) {
      let sizeRes = await client.query(
        `SELECT s.id FROM product_available_sizes pas
         JOIN sizes s ON s.id = pas.size_id
         WHERE pas.product_id = $1 AND pas.material_id = $2
           AND pas.sleeve_type_id IS NOT DISTINCT FROM $3 AND LOWER(s.code) = LOWER($4)
         LIMIT 1`,
        [productId, materialId, sleeveTypeId, sizeCode]
      );
      if (!sizeRes.rows.length && !requireActiveProduct) {
        sizeRes = await client.query(
          `SELECT id FROM sizes WHERE LOWER(code) = LOWER($1) LIMIT 1`,
          [sizeCode]
        );
      }
      if (!sizeRes.rows.length) {
        throw Object.assign(
          new Error(`Ukuran ${sizeCode} tidak tersedia pada item ${itemIndex + 1}.`),
          { status: 400 }
        );
      }
      const sizeId = sizeRes.rows[0].id;
      const existingRow = existingByKey.get(
        buildExistingLineKey(
          productId,
          materialId,
          colorId,
          sleeveTypeId,
          printConfigId,
          sizeId
        )
      );

      let unitPrice = manualPrice;
      let isCustom = manualPrice !== null;
      let lineOverrideReason = manualPrice !== null ? overrideReason : null;

      if (unitPrice === null) {
        const ruleRes = await client.query(
          `SELECT selling_price FROM product_price_rules
           WHERE product_id = $1 AND material_id = $2
             AND sleeve_type_id IS NOT DISTINCT FROM $3
             AND size_id = $4 AND print_config_id IS NOT DISTINCT FROM $5
             AND price_tier = $6
           LIMIT 1`,
          [productId, materialId, sleeveTypeId, sizeId, printConfigId, priceTier]
        );
        if (ruleRes.rows.length) {
          unitPrice = Number(ruleRes.rows[0].selling_price);
        } else if (!requireActiveProduct && existingRow) {
          unitPrice = Number(existingRow.unit_price);
          isCustom = Boolean(existingRow.is_custom);
          lineOverrideReason = existingRow.price_override_reason || null;
        } else {
          throw Object.assign(
            new Error(
              `Harga katalog untuk ukuran ${sizeCode} pada item ${itemIndex + 1} belum tersedia. Isi harga manual beserta alasannya.`
            ),
            { status: 400 }
          );
        }
      }

      const lineTotal = unitPrice * qty;
      subtotal += lineTotal;
      preparedLines.push({
        sizeId,
        sizeCode,
        quantity: qty,
        unitPrice,
        lineTotal,
        isCustom,
        overrideReason: lineOverrideReason,
      });
    }

    preparedItems.push({
      item,
      productId,
      materialId,
      colorId,
      printConfigId,
      printPosition: item.print_position || item.printPosition || printCode || null,
      sleeveTypeId,
      priceTier,
      customPrintNotes,
      preparedLines,
    });
  }

  return { subtotal, preparedItems };
}

async function insertPreparedOrderItems(client, orderId, preparedItems) {
  for (const {
    item,
    productId,
    materialId,
    colorId,
    printConfigId,
    printPosition,
    sleeveTypeId,
    priceTier,
    customPrintNotes,
    preparedLines,
  } of preparedItems) {
    for (const line of preparedLines) {
      await client.query(
        `INSERT INTO order_items (
           order_id, product_id, material_id, color_id, print_config_id,
           sleeve_type_id, size_id, quantity, price_tier, is_custom,
           unit_price, line_total, price_override_reason, print_position,
           design_size, design_link, custom_print_notes
         ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12,$13,$14,$15,$16,$17)`,
        [
          orderId,
          productId,
          materialId,
          colorId,
          printConfigId,
          sleeveTypeId,
          line.sizeId,
          line.quantity,
          priceTier,
          line.isCustom,
          line.unitPrice,
          line.lineTotal,
          line.overrideReason,
          printPosition,
          item.design_size || null,
          item.design_link || null,
          customPrintNotes,
        ]
      );
    }
  }
}

async function createOrder(body) {
  const client = await pool.connect();
  let createdOrderId;
  try {
    const customerName = String(body.customer_name || "").trim();
    const whatsapp = String(body.customer_whatsapp || "").trim();
    const items = Array.isArray(body.items) ? body.items : [];
    const orderDate = parseDateInputToIso(String(body.order_date || ""));
    const deadline = parseDateInputToIso(String(body.deadline || ""));
    const finalPaymentDueDate = body.final_payment_due_date
      ? parseDateInputToIso(String(body.final_payment_due_date))
      : null;

    if (!customerName || !whatsapp || !orderDate || !deadline || items.length === 0) {
      throw Object.assign(new Error("Nama pemesan, WhatsApp, tanggal pesanan, tenggat, dan minimal satu item wajib diisi."), { status: 400 });
    }
    if (body.final_payment_due_date && !finalPaymentDueDate) {
      throw Object.assign(new Error("Batas pelunasan tidak valid."), { status: 400 });
    }

    await client.query("BEGIN");
    const orderMonth = orderDate.slice(0, 7).replace("-", "");
    const numberPrefix = `QAOS-${orderMonth}-`;
    await client.query("SELECT pg_advisory_xact_lock(hashtext($1))", [numberPrefix]);
    const numberRes = await client.query(
      `SELECT COALESCE(MAX(NULLIF(regexp_replace(order_number, '^.*-', ''), '')::integer), 0) + 1 AS next_number
       FROM orders WHERE order_number LIKE $1`,
      [`${numberPrefix}%`]
    );
    const orderNumber = `${numberPrefix}${String(numberRes.rows[0].next_number).padStart(3, "0")}`;

    const { subtotal, preparedItems } = await prepareOrderItems(client, items, {
      requireActiveProduct: true,
    });

    const discount = Number(body.discount_amount) || 0;
    const additionalCost = Number(body.additional_cost) || 0;
    const totalAmount = Math.max(0, subtotal - discount) + additionalCost;
    const dpTarget = body.dp_target_amount === "" || body.dp_target_amount == null
      ? Math.ceil(totalAmount * 0.5)
      : Number(body.dp_target_amount);
    if ([discount, additionalCost, dpTarget].some((value) => !Number.isFinite(value) || value < 0) || dpTarget > totalAmount) {
      throw Object.assign(new Error("Diskon, ongkos tambahan, atau target DP tidak valid."), { status: 400 });
    }

    const orderRes = await client.query(
      `INSERT INTO orders (
         order_number, production_status, customer_name, customer_whatsapp,
         customer_institution, shipping_address, raw_whatsapp_chat, order_date,
         deadline, final_payment_due_date, dp_target_amount, subtotal_amount,
         discount_amount, additional_cost, total_amount, notes, priority,
         stock_status, shipping_info, payment_status, ai_predicted_days
       ) VALUES ($1, 'DRAFT', $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16, $17, $18, 'Belum DP', $19)
       RETURNING id`,
      [orderNumber, customerName, whatsapp, body.customer_institution || null,
        body.shipping_address || null, body.raw_whatsapp_chat || null, orderDate, deadline,
        finalPaymentDueDate, dpTarget, subtotal, discount, additionalCost, totalAmount,
        body.notes || null, body.priority === "mendesak" ? "mendesak" : "normal",
        body.stock_status === "kosong" ? "kosong" : "ready",
        body.shipping_info || null,
        Number.isInteger(Number(body.ai_predicted_days)) && Number(body.ai_predicted_days) > 0
          ? Number(body.ai_predicted_days) : null]
    );
    createdOrderId = orderRes.rows[0].id;

    await insertPreparedOrderItems(client, createdOrderId, preparedItems);
    await client.query(
      `INSERT INTO order_status_logs (order_id, from_status, to_status, notes)
       VALUES ($1, NULL, 'DRAFT', 'Pesanan dibuat')`,
      [createdOrderId]
    );
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    console.error("Error createOrder:", err);
    throw err;
  } finally {
    client.release();
  }
  return createdOrderId;
};

async function getOrderById(id) {
  const isNumeric = /^\d+$/.test(String(id));
  const orderRes = await pool.query(
    `SELECT orders.*, order_number AS order_code, production_status AS status,
            customer_whatsapp AS customer_phone, deadline AS deadline_date,
            subtotal_amount AS subtotal, dp_target_amount AS dp_amount
     FROM orders WHERE ${isNumeric ? "id" : "order_number"} = $1`,
    [isNumeric ? Number(id) : id]
  );
  if (!orderRes.rows.length) return null;
  const order = orderRes.rows[0];
  const [itemsRes, paymentsRes, logsRes] = await Promise.all([
    pool.query(
      `SELECT oi.*, s.code AS size_code, oi.quantity AS total_qty,
              jsonb_build_object(s.code, jsonb_build_object('qty', oi.quantity, 'surcharge', 0)) AS size_breakdown,
              m.name AS material, st.name AS sleeve_type, p.code AS product_code,
              p.name AS product_name, c.name AS color_name, c.hex_code AS color_hex,
              cfg.customization_code AS print_code, cfg.custom_method, cfg.print_details
       FROM order_items oi
       JOIN sizes s ON s.id = oi.size_id
       JOIN materials m ON m.id = oi.material_id
       LEFT JOIN sleeve_types st ON st.id = oi.sleeve_type_id
       LEFT JOIN products p ON p.id = oi.product_id
       LEFT JOIN colors c ON c.id = oi.color_id
       LEFT JOIN print_configs cfg ON cfg.id = oi.print_config_id
       WHERE oi.order_id = $1 ORDER BY oi.id ASC`,
      [order.id]
    ),
    pool.query("SELECT * FROM payments WHERE order_id = $1 ORDER BY id ASC", [order.id]),
    pool.query("SELECT * FROM order_status_logs WHERE order_id = $1 ORDER BY created_at ASC, id ASC", [order.id]),
  ]);
  return { order, items: itemsRes.rows, payments: paymentsRes.rows, logs: logsRes.rows };
}

function predictionValueFromNotes(notes, label) {
  const value = String(notes || "").split("|").map((part) => part.trim())
    .find((part) => part.toLowerCase().startsWith(`${label.toLowerCase()}:`));
  return value ? value.slice(label.length + 1).trim() || null : null;
}

function getPredictionProductType(productCode) {
  return ({
    KAOS: "Kaos",
    POLO: "Kaos Polo",
    TOPI: "Topi",
    JERSEY: "Jersey",
    TOTEBAG_VELCRO: "Tote Bag",
    TOTEBAG_ZIPPER: "Tote Bag",
  })[productCode] || null;
}

function getPredictionSleeve(productCode, sleeveType) {
  if (!["KAOS", "POLO", "JERSEY"].includes(productCode)) return null;
  const normalized = String(sleeveType || "").trim().toLowerCase();
  if (!normalized) return null;
  if (normalized.includes("3/4")) return undefined;
  if (normalized.includes("short")) return "Short Sleeve";
  if (normalized.includes("long")) return "Long Sleeve";
  return undefined;
}

function getPredictionInput(detail) {
  const unsupportedProduct = detail.items.find((item) => !getPredictionProductType(item.product_code));
  if (unsupportedProduct) {
    return { reason: `Prediksi AI belum mendukung produk ${unsupportedProduct.product_name || unsupportedProduct.product_code}.` };
  }

  const groupedItems = new Map();
  for (const item of detail.items) {
    const productCode = String(item.product_code || "").toUpperCase();
    const sleeve = getPredictionSleeve(productCode, item.sleeve_type);
    if (sleeve === undefined) {
      return { reason: `Prediksi AI belum mendukung tipe lengan ${item.sleeve_type} pada katalog.` };
    }
    const method = item.custom_method || predictionValueFromNotes(item.custom_print_notes, "Metode");
    const code = productCode === "JERSEY" && (item.print_code === "FP" || item.print_code === "FULL_PRINT")
      ? "FP"
      : item.print_code && item.print_code !== "A.custom" ? item.print_code : null;
    const productType = getPredictionProductType(productCode);
    const groupKey = JSON.stringify([productType, item.material || null, sleeve, method || null, code]);
    if (!groupedItems.has(groupKey)) {
      groupedItems.set(groupKey, {
        product_type: productType,
        sleeve_type: sleeve,
        material: item.material || null,
        customization_type: method || null,
        customization_code: code,
        size_breakdown: new Map(),
      });
    }
    const group = groupedItems.get(groupKey);
    group.size_breakdown.set(item.size_code,
      (group.size_breakdown.get(item.size_code) || 0) + Number(item.quantity));
  }

  const items = Array.from(groupedItems.values(), (group) => ({
    ...group,
    size_breakdown: Array.from(group.size_breakdown, ([size, quantity]) => ({ size, quantity })),
  }));
  const totalQuantity = items.reduce((sum, item) => sum + item.size_breakdown
    .reduce((itemSum, size) => itemSum + size.quantity, 0), 0);
  const orderDate =
    dateOnly(detail.order.order_date) || String(detail.order.order_date).slice(0, 10);
  const stockStatus = String(detail.order.stock_status || "ready").toLowerCase() === "kosong"
    ? "Kosong"
    : "Ready";
  const orderPriority = String(detail.order.priority || "normal").toLowerCase() === "mendesak"
    ? "Urgent"
    : "Normal";

  return {
    totalQuantity,
    payload: { order_date: orderDate, stock_status: stockStatus, order_priority: orderPriority, items },
  };
}

async function predictOrderDuration(id) {
  const aiService = require("./aiService");
  const detail = await getOrderById(id);
  if (!detail) throw Object.assign(new Error("Pesanan tidak ditemukan."), { status: 404 });
  const orderId = detail.order.id;
  const currentStatus = detail.order.ai_prediction_status;

  if (currentStatus === "COMPLETED") return { status: currentStatus, detail };

  const predictionInput = getPredictionInput(detail);
  if (predictionInput.reason) {
    await pool.query(
      `UPDATE orders SET ai_prediction_status = 'UNSUPPORTED', ai_prediction_message = $1,
       updated_at = NOW() WHERE id = $2`, [predictionInput.reason, orderId]
    );
    return { status: "UNSUPPORTED", message: predictionInput.reason, detail: await getOrderById(orderId) };
  }

  // Re-evaluate previous unsupported orders so newly supported AI inputs can run.
  if (currentStatus === "UNSUPPORTED") {
    await pool.query(
      `UPDATE orders SET ai_prediction_status = 'PENDING', ai_prediction_message = NULL,
       updated_at = NOW() WHERE id = $1`, [orderId]
    );
  }

  try {
    const prediction = await aiService.predictProductionDuration(predictionInput.payload);
    if (prediction.total_quantity !== predictionInput.totalQuantity) {
      throw Object.assign(new Error(
        `Prediksi AI menghitung ${prediction.total_quantity} pcs, sedangkan detail pesanan berjumlah ${predictionInput.totalQuantity} pcs.`
      ), { status: 502 });
    }
    await pool.query(
      `UPDATE orders SET ai_predicted_days = $1, ai_estimated_completion_date = $2,
       ai_prediction_total_quantity = $3, ai_model_version = $4, ai_prediction_status = 'COMPLETED',
       ai_prediction_message = NULL, updated_at = NOW() WHERE id = $5`,
      [prediction.estimated_days, prediction.estimated_completion_date, prediction.total_quantity,
        prediction.model_version, orderId]
    );
    return { status: "COMPLETED", detail: await getOrderById(orderId) };
  } catch (err) {
    await pool.query(
      `UPDATE orders SET ai_prediction_status = 'FAILED', ai_prediction_message = $1,
       updated_at = NOW() WHERE id = $2`, [String(err.message || "Prediksi AI gagal.").slice(0, 2000), orderId]
    );
    throw err;
  }
}

async function getOrderListRows() {
  const orderRes = await pool.query(`
    SELECT orders.*, order_number AS order_code, production_status AS status,
           customer_whatsapp AS customer_phone, deadline AS deadline_date,
           subtotal_amount AS subtotal, dp_target_amount AS dp_amount
    FROM orders ORDER BY created_at DESC, id DESC
  `);
  if (!orderRes.rows.length) return [];
  const orderIds = orderRes.rows.map((row) => row.id);
  const [itemsRes, paymentsRes] = await Promise.all([
    pool.query(
      `SELECT oi.*, s.code AS size_code, oi.quantity AS total_qty,
              jsonb_build_object(s.code, jsonb_build_object('qty', oi.quantity, 'surcharge', 0)) AS size_breakdown,
              m.name AS material, st.name AS sleeve_type, p.code AS product_code,
              p.name AS product_name, c.name AS color_name, c.hex_code AS color_hex,
              cfg.customization_code AS print_code, cfg.custom_method, cfg.print_details
       FROM order_items oi JOIN sizes s ON s.id = oi.size_id
       JOIN materials m ON m.id = oi.material_id
       LEFT JOIN sleeve_types st ON st.id = oi.sleeve_type_id
       LEFT JOIN products p ON p.id = oi.product_id
       LEFT JOIN colors c ON c.id = oi.color_id
       LEFT JOIN print_configs cfg ON cfg.id = oi.print_config_id
       WHERE oi.order_id = ANY($1::int[]) ORDER BY oi.id ASC`, [orderIds]
    ),
    pool.query("SELECT * FROM payments WHERE order_id = ANY($1::int[]) ORDER BY id ASC", [orderIds]),
  ]);
  const itemsByOrder = new Map();
  for (const row of itemsRes.rows) {
    if (!itemsByOrder.has(row.order_id)) itemsByOrder.set(row.order_id, []);
    itemsByOrder.get(row.order_id).push(row);
  }
  const paymentsByOrder = new Map();
  for (const row of paymentsRes.rows) {
    if (!paymentsByOrder.has(row.order_id)) paymentsByOrder.set(row.order_id, []);
    paymentsByOrder.get(row.order_id).push(row);
  }
  return orderRes.rows.map((order) => ({
    order,
    items: itemsByOrder.get(order.id) || [],
    payments: paymentsByOrder.get(order.id) || [],
  }));
}

function dateOnly(value) {
  if (!value) return null;
  if (value instanceof Date) {
    if (Number.isNaN(value.getTime())) return null;
    const year = value.getFullYear();
    const month = String(value.getMonth() + 1).padStart(2, "0");
    const day = String(value.getDate()).padStart(2, "0");
    return `${year}-${month}-${day}`;
  }
  const match = String(value).match(/^\d{4}-\d{2}-\d{2}/);
  return match ? match[0] : null;
}

function dayDifference(from, to) {
  const fromDate = new Date(`${from}T00:00:00Z`);
  const toDate = new Date(`${to}T00:00:00Z`);
  return Math.round((toDate - fromDate) / 86400000);
}

function jakartaToday() {
  const parts = new Intl.DateTimeFormat("en-CA", {
    timeZone: "Asia/Jakarta",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).formatToParts(new Date());
  const values = Object.fromEntries(parts.map(({ type, value }) => [type, value]));
  return `${values.year}-${values.month}-${values.day}`;
}

async function getDeadlineNotifications(today = jakartaToday()) {
  const result = await pool.query(
    `SELECT id, order_number, customer_name, customer_institution, production_status,
            deadline, ai_estimated_completion_date
     FROM orders
     WHERE UPPER(production_status) NOT IN ('COMPLETED', 'DONE')
     ORDER BY deadline ASC NULLS LAST, ai_estimated_completion_date ASC NULLS LAST`
  );

  const notifications = [];
  for (const order of result.rows) {
    const orderCode = order.order_number || `Pesanan #${order.id}`;
    const customer = order.customer_institution || order.customer_name || "Pelanggan";
    const deadlines = [
      { kind: "order-deadline", date: dateOnly(order.deadline), title: "Deadline Pesanan" },
      ...(["READY_TO_SHIP", "READY", "COMPLETED", "DONE"].includes(String(order.production_status || "").toUpperCase())
        ? []
        : [{ kind: "production-deadline", date: dateOnly(order.ai_estimated_completion_date), title: "Deadline Produksi" }]),
    ];

    for (const deadline of deadlines) {
      if (!deadline.date) continue;
      const daysUntil = dayDifference(today, deadline.date);
      if (daysUntil >= 0 && daysUntil !== 3 && daysUntil !== 1 && daysUntil !== 0) continue;

      const overdueDays = Math.abs(daysUntil);
      const when = daysUntil < 0
        ? `terlambat ${overdueDays} hari`
        : daysUntil === 0 ? "jatuh tempo hari ini" : `jatuh tempo ${daysUntil} hari lagi`;
      const scheduleKey = daysUntil < 0 ? `overdue-${today}` : `due-${daysUntil}`;
      notifications.push({
        id: `${order.id}:${deadline.kind}:${deadline.date}:${scheduleKey}`,
        orderId: order.order_number || order.id,
        type: deadline.kind === "production-deadline" ? "deadline" : "order",
        title: deadline.title,
        desc: `${orderCode} (${customer}) ${when}.`,
        time: daysUntil < 0
          ? `Terlambat ${overdueDays} hari`
          : daysUntil === 0 ? "Hari ini" : daysUntil === 1 ? "Besok" : "3 hari lagi",
        dueDate: deadline.date,
        daysUntil,
      });
    }
  }
  return notifications;
}

// GET /api/orders

async function updateOrderStatus(id, nextStatus, notes) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const numeric = /^\d+$/.test(String(id));
    const result = await client.query(
      `SELECT id, production_status, total_amount FROM orders
       WHERE ${numeric ? "id" : "order_number"} = $1 FOR UPDATE`,
      [numeric ? Number(id) : id]
    );
    if (!result.rows.length) throw Object.assign(new Error("Pesanan tidak ditemukan."), { status: 404 });
    const order = result.rows[0];
    await client.query("UPDATE orders SET production_status = $1, updated_at = NOW() WHERE id = $2", [nextStatus, order.id]);
    await client.query(
      "INSERT INTO order_status_logs (order_id, from_status, to_status, notes) VALUES ($1,$2,$3,$4)",
      [order.id, order.production_status, nextStatus, notes || `Status diperbarui menjadi ${nextStatus}`]
    );
    await client.query("COMMIT");
    return order.id;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function recordOrderPayment(id, payload) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const numeric = /^\d+$/.test(String(id));
    const orderResult = await client.query(
      `SELECT id, total_amount FROM orders
       WHERE ${numeric ? "id" : "order_number"} = $1 FOR UPDATE`,
      [numeric ? Number(id) : id]
    );
    if (!orderResult.rows.length) {
      throw Object.assign(new Error("Pesanan tidak ditemukan."), { status: 404 });
    }

    const order = orderResult.rows[0];
    const amount = Math.round(Number(payload.amount) * 100) / 100;
    const paymentDate = new Date(payload.paid_at);
    if (!Number.isFinite(amount) || amount <= 0 || Number.isNaN(paymentDate.getTime())) {
      throw Object.assign(new Error("Jumlah dan tanggal pembayaran tidak valid."), { status: 400 });
    }

    const paidResult = await client.query(
      `SELECT COALESCE(SUM(amount), 0) AS total_paid
       FROM payments WHERE order_id = $1 AND status = 'VERIFIED'`,
      [order.id]
    );
    const totalAmount = Math.max(0, Number(order.total_amount) || 0);
    const totalPaid = Number(paidResult.rows[0].total_paid) || 0;
    const remaining = Math.max(0, totalAmount - totalPaid);
    if (amount > remaining + 0.001) {
      throw Object.assign(
        new Error(`Jumlah pembayaran melebihi sisa tagihan Rp ${Math.round(remaining).toLocaleString("id-ID")}.`),
        { status: 400 }
      );
    }
    if (payload.payment_stage === "FULL" && (totalPaid > 0 || Math.abs(amount - remaining) > 0.001)) {
      throw Object.assign(
        new Error("Pembayaran penuh hanya dapat dicatat sekali untuk seluruh sisa tagihan."),
        { status: 400 }
      );
    }

    await client.query(
      `INSERT INTO payments (order_id, payment_stage, amount, payment_method, status, paid_at)
       VALUES ($1, $2, $3, $4, 'VERIFIED', $5)`,
      [order.id, payload.payment_stage, amount, payload.payment_method, paymentDate]
    );

    const nextTotalPaid = totalPaid + amount;
    const paymentStatus = nextTotalPaid >= totalAmount ? "Lunas" : "Sudah DP";
    await client.query(
      `UPDATE orders SET payment_status = $1, updated_at = NOW() WHERE id = $2`,
      [paymentStatus, order.id]
    );

    await client.query("COMMIT");
    return order.id;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function rejectOrderPayment(id, paymentId, reason) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const numeric = /^\d+$/.test(String(id));
    const orderResult = await client.query(
      `SELECT id, total_amount FROM orders
       WHERE ${numeric ? "id" : "order_number"} = $1 FOR UPDATE`,
      [numeric ? Number(id) : id]
    );
    if (!orderResult.rows.length) {
      throw Object.assign(new Error("Pesanan tidak ditemukan."), { status: 404 });
    }
    const order = orderResult.rows[0];
    const paymentResult = await client.query(
      `UPDATE payments SET status = 'REJECTED', rejection_reason = $1
       WHERE id = $2 AND order_id = $3 AND status = 'VERIFIED'
       RETURNING id`,
      [String(reason || "").trim(), Number(paymentId), order.id]
    );
    if (!paymentResult.rows.length) {
      throw Object.assign(new Error("Pembayaran tidak ditemukan atau sudah dikoreksi."), { status: 404 });
    }

    const paidResult = await client.query(
      `SELECT COALESCE(SUM(amount), 0) AS total_paid
       FROM payments WHERE order_id = $1 AND status = 'VERIFIED'`,
      [order.id]
    );
    const totalPaid = Number(paidResult.rows[0].total_paid) || 0;
    const totalAmount = Math.max(0, Number(order.total_amount) || 0);
    const paymentStatus = totalPaid === 0 ? "Belum DP" : totalPaid >= totalAmount ? "Lunas" : "Sudah DP";
    await client.query(
      `UPDATE orders SET payment_status = $1, updated_at = NOW() WHERE id = $2`,
      [paymentStatus, order.id]
    );

    await client.query("COMMIT");
    return order.id;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function updateOrderDetails(id, payload) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const numeric = /^\d+$/.test(String(id));
    const result = await client.query(
      `SELECT * FROM orders WHERE ${numeric ? "id" : "order_number"} = $1 FOR UPDATE`,
      [numeric ? Number(id) : id]
    );
    if (!result.rows.length) {
      throw Object.assign(new Error("Pesanan tidak ditemukan."), { status: 404 });
    }
    const order = result.rows[0];

    const {
      customer,
      contact,
      phone,
      address,
      items,
      product_id,
      material_id,
      color_id,
      sleeve_type_id,
      print_config_id,
      quantities,
      color,
      sleeve,
      sleeveType,
      method,
      sizes,
      printPosition,
      customPosition,
      deadline,
      notes,
      subtotal,
      discount,
    } = payload;

    const existingItemsRes = await client.query(
      `SELECT oi.*, st.name AS sleeve_type, cfg.customization_code AS print_code
       FROM order_items oi
       LEFT JOIN sleeve_types st ON st.id = oi.sleeve_type_id
       LEFT JOIN print_configs cfg ON cfg.id = oi.print_config_id
       WHERE oi.order_id = $1 ORDER BY oi.id ASC`,
      [order.id]
    );
    const existingRows = existingItemsRes.rows;
    const existingPredictionSignature = getPredictionItemsSignature(existingRows);
    const baseItem = existingRows[0] || {};

    let itemsToSave = null;
    if (Array.isArray(items)) {
      if (items.length === 0) {
        throw Object.assign(new Error("Minimal satu item pesanan wajib diisi."), { status: 400 });
      }
      itemsToSave = items;
    } else if (
      product_id ||
      material_id ||
      (quantities && typeof quantities === "object") ||
      sizes
    ) {
      itemsToSave = [
        {
          product_id: product_id || baseItem.product_id,
          material_id: material_id || baseItem.material_id,
          color_id: color_id !== undefined ? color_id : baseItem.color_id,
          color,
          sleeve_type_id:
            sleeve_type_id !== undefined ? sleeve_type_id : baseItem.sleeve_type_id,
          sleeveType: sleeveType || sleeve,
          print_config_id:
            print_config_id !== undefined ? print_config_id : baseItem.print_config_id,
          printPosition: printPosition || baseItem.print_position || baseItem.print_code,
          customPosition,
          method,
          quantities,
          sizes,
          design_size: baseItem.design_size,
          design_link: baseItem.design_link,
          custom_print_notes: baseItem.custom_print_notes,
        },
      ];
    }

    let calculatedSubtotal =
      subtotal !== undefined ? Number(subtotal) : Number(order.subtotal_amount);
    let predictionItemsChanged = false;

    if (itemsToSave) {
      const { subtotal: itemsSubtotal, preparedItems } = await prepareOrderItems(
        client,
        itemsToSave,
        {
          requireActiveProduct: false,
          existingRows,
        }
      );
      predictionItemsChanged = existingPredictionSignature !== getPredictionItemsSignature(preparedItems);

      await client.query(`DELETE FROM order_items WHERE order_id = $1`, [order.id]);
      await insertPreparedOrderItems(client, order.id, preparedItems);
      calculatedSubtotal = itemsSubtotal;
    }

    if (!Number.isFinite(calculatedSubtotal) || calculatedSubtotal < 0) {
      throw Object.assign(new Error("Subtotal pesanan tidak valid."), { status: 400 });
    }

    const nextDiscount =
      discount !== undefined ? Number(discount) : Number(order.discount_amount);
    if (!Number.isFinite(nextDiscount) || nextDiscount < 0) {
      throw Object.assign(new Error("Nominal diskon tidak valid."), { status: 400 });
    }
    const clampedDiscount = Math.min(nextDiscount, calculatedSubtotal);
    const additionalCost = Number(order.additional_cost) || 0;
    const nextTotal = Math.max(0, calculatedSubtotal - clampedDiscount) + additionalCost;

    const parsedDeadline = deadline
      ? parseFlexibleDateInputToIso(deadline)
      : null;
    if (deadline && !parsedDeadline && String(deadline).trim() !== "-") {
      throw Object.assign(new Error("Format tanggal deadline tidak valid."), { status: 400 });
    }

    await client.query(
      `UPDATE orders SET
         customer_institution = COALESCE($1, customer_institution),
         customer_name = COALESCE($2, customer_name),
         customer_whatsapp = COALESCE($3, customer_whatsapp),
         shipping_address = COALESCE($4, shipping_address),
         deadline = $5,
         notes = COALESCE($6, notes),
         subtotal_amount = $7,
         discount_amount = $8,
         total_amount = $9,
         ai_predicted_days = CASE WHEN $11 THEN NULL ELSE ai_predicted_days END,
         ai_estimated_completion_date = CASE WHEN $11 THEN NULL ELSE ai_estimated_completion_date END,
         ai_prediction_total_quantity = CASE WHEN $11 THEN NULL ELSE ai_prediction_total_quantity END,
         ai_model_version = CASE WHEN $11 THEN NULL ELSE ai_model_version END,
         ai_prediction_status = CASE WHEN $11 THEN 'PENDING' ELSE ai_prediction_status END,
         ai_prediction_message = CASE WHEN $11 THEN NULL ELSE ai_prediction_message END,
         updated_at = NOW()
       WHERE id = $10`,
      [
        customer ?? order.customer_institution,
        contact ?? order.customer_name,
        phone ?? order.customer_whatsapp,
        address ?? order.shipping_address,
        parsedDeadline || order.deadline,
        notes ?? order.notes,
        calculatedSubtotal,
        clampedDiscount,
        nextTotal,
        order.id,
        predictionItemsChanged,
      ]
    );

    const verifiedPaid = await client.query(
      `SELECT COALESCE(SUM(amount), 0) AS total_paid
       FROM payments WHERE order_id = $1 AND status = 'VERIFIED'`,
      [order.id]
    );
    const totalPaidAfterEdit = Number(verifiedPaid.rows[0].total_paid) || 0;
    const nextPaymentStatus = totalPaidAfterEdit === 0
      ? "Belum DP"
      : totalPaidAfterEdit >= nextTotal ? "Lunas" : "Sudah DP";
    await client.query(
      `UPDATE orders SET payment_status = $1 WHERE id = $2`,
      [nextPaymentStatus, order.id]
    );

    await client.query("COMMIT");
    return order.id;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

async function deleteOrder(id) {
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    const numeric = /^\d+$/.test(String(id));
    const result = await client.query(
      `SELECT id, order_number FROM orders
       WHERE ${numeric ? "id" : "order_number"} = $1 FOR UPDATE`,
      [numeric ? Number(id) : id]
    );
    if (!result.rows.length) {
      throw Object.assign(new Error("Pesanan tidak ditemukan."), { status: 404 });
    }
    const order = result.rows[0];

    await client.query("DELETE FROM documents WHERE order_code = $1", [order.order_number]);
    await client.query("DELETE FROM payments WHERE order_id = $1", [order.id]);
    await client.query("DELETE FROM order_status_logs WHERE order_id = $1", [order.id]);
    await client.query("DELETE FROM order_items WHERE order_id = $1", [order.id]);
    await client.query("DELETE FROM orders WHERE id = $1", [order.id]);

    await client.query("COMMIT");
    return order;
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

module.exports = {
  getOrderCatalog,
  createOrder,
  getOrderById,
  getOrderListRows,
  predictOrderDuration,
  getDeadlineNotifications,
  updateOrderStatus,
  recordOrderPayment,
  rejectOrderPayment,
  updateOrderDetails,
  deleteOrder,
};

import { useState, useMemo, useEffect, useCallback } from "react";
import {
  X,
  Pencil,
  Package,
  HelpCircle,
  Check,
  Plus,
  Trash2,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import { orderApi } from "../../../services/orderService";
import "../../../styles/css/edit-order-modal.css";

const formatCurrency = (val) =>
  new Intl.NumberFormat("id-ID").format(Math.max(0, Math.round(val || 0)));

const norm = (val) => String(val || "").trim().toLowerCase();

function extractQuantitiesFromItemOrOrder(item, fallbackOrder) {
  const result = {};

  if (item?.size_breakdown && typeof item.size_breakdown === "object") {
    for (const [code, info] of Object.entries(item.size_breakdown)) {
      const qty =
        typeof info === "object" && info !== null ? Number(info.qty) : Number(info);
      if (code && qty > 0) {
        result[String(code).trim()] = String(qty);
      }
    }
  }

  if (Object.keys(result).length === 0 && item?.size_code) {
    const code = String(item.size_code).trim();
    const qty = Number(item.quantity ?? item.total_qty) || 0;
    if (code && qty > 0) {
      result[code] = String(qty);
    }
  }

  if (Object.keys(result).length === 0 && typeof item?.sizes === "string") {
    for (const part of item.sizes.split(",")) {
      const match = part.trim().match(/^([A-Za-z0-9\s]+?)\s*\((\d+)\)$/);
      if (match && Number(match[2]) > 0) {
        result[match[1].trim()] = String(Number(match[2]));
      }
    }
  }

  if (
    Object.keys(result).length === 0 &&
    fallbackOrder &&
    (!Array.isArray(fallbackOrder.items) || fallbackOrder.items.length <= 1) &&
    typeof fallbackOrder.sizes === "string"
  ) {
    for (const part of fallbackOrder.sizes.split(",")) {
      const match = part.trim().match(/^([A-Za-z0-9\s]+?)\s*\((\d+)\)$/);
      if (match && Number(match[2]) > 0) {
        result[match[1].trim()] = String(Number(match[2]));
      }
    }
  }

  return result;
}

function buildInitialItemDraft(rawItem, order, index = 0) {
  const item = rawItem || {};
  const sleeveVal = item.sleeveType || item.sleeve_type || (index === 0 ? order?.sleeveType : "");
  const posVal = item.printPosition || item.print_code || (index === 0 ? order?.printPosition : "") || "A1";
  const customPosVal =
    posVal === "A.custom"
      ? item.customPosition ||
        item.print_details ||
        (index === 0 &&
        order?.customPosition &&
        order?.customPosition !== "posisi kustom lainnya"
          ? order.customPosition
          : "")
      : "";
  const isCustom = Boolean(item.is_custom);
  const uniformUnitPrice =
    isCustom && item.unit_price != null && item.unit_price !== ""
      ? String(Number(item.unit_price))
      : "";

  return {
    key: item.id || `item-${index}-${Date.now()}`,
    id: item.id,
    row_ids: Array.isArray(item.row_ids) ? item.row_ids : item.id ? [item.id] : [],
    product_code: item.product_code || "",
    productId: item.product_id ? String(item.product_id) : "",
    materialId: item.material_id ? String(item.material_id) : "",
    colorId: item.color_id ? String(item.color_id) : "",
    sleeveTypeId: item.sleeve_type_id
      ? String(item.sleeve_type_id)
      : norm(sleeveVal) === "none"
      ? "none"
      : "",
    method: item.method || item.custom_method || (index === 0 ? order?.method : "") || "",
    printConfigId: item.print_config_id ? String(item.print_config_id) : "",
    printPosition: posVal,
    customPositionDetail: customPosVal,
    quantities: extractQuantitiesFromItemOrOrder(item, index === 0 ? order : null),
    manualUnitPrice: uniformUnitPrice,
    priceOverrideReason: isCustom
      ? item.price_override_reason || "Harga kustom pesanan"
      : "",
    sizeUnitPrices:
      item.size_unit_prices && typeof item.size_unit_prices === "object"
        ? item.size_unit_prices
        : {},
    custom_print_notes: item.custom_print_notes || "",
    design_size: item.design_size || "",
    design_link: item.design_link || "",
    fallbackName: item.product_name || item.productName || (index === 0 ? order?.productName : "") || "",
    fallbackMaterial: item.material || (index === 0 ? order?.material : "") || "",
    fallbackColor: item.color || item.color_name || (index === 0 ? order?.color : "") || "Standar",
    fallbackSleeve: sleeveVal || "Short Sleeve",
  };
}

function createEmptyItemDraft(index = 0) {
  return {
    key: `new-item-${index}-${Date.now()}`,
    row_ids: [],
    product_code: "",
    productId: "",
    materialId: "",
    colorId: "",
    sleeveTypeId: "",
    method: "",
    printConfigId: "",
    printPosition: "A1",
    customPositionDetail: "",
    quantities: {},
    manualUnitPrice: "",
    priceOverrideReason: "",
    sizeUnitPrices: {},
    custom_print_notes: "",
    design_size: "",
    design_link: "",
    fallbackName: "",
    fallbackMaterial: "",
    fallbackColor: "Standar",
    fallbackSleeve: "Short Sleeve",
  };
}

function resolveDefaultSleeveId(catalog, productId, materialId) {
  if (!catalog || !productId || !materialId) return "";
  const availableKeys = new Set(
    (catalog.availableSizes || [])
      .filter(
        (row) =>
          String(row.product_id) === String(productId) &&
          String(row.material_id) === String(materialId)
      )
      .map((row) => String(row.sleeve_type_id || "none"))
  );
  if (availableKeys.size === 1) return [...availableKeys][0];
  const productCode = catalog.products?.find(
    (row) => String(row.id) === String(productId)
  )?.code;
  if (productCode && !["KAOS", "POLO", "JERSEY"].includes(productCode)) {
    const noneRow = (catalog.sleeveCatalog || []).find(
      (row) => norm(row.name) === "none"
    );
    if (noneRow && (availableKeys.has(String(noneRow.id)) || !availableKeys.has("none"))) {
      return String(noneRow.id);
    }
    return "none";
  }
  return "";
}

function resolveItemFromCatalog(draft, catalog, order, isFirstItem) {
  if (!catalog) return draft;
  const next = { ...draft };

  let resolvedProdId = next.productId;
  if (!resolvedProdId && Array.isArray(catalog.products)) {
    const pNameLower = norm(next.fallbackName || (isFirstItem ? order?.productName : ""));
    const pCodeLower = norm(next.product_code);
    const sortedProds = [...catalog.products].sort(
      (a, b) => b.name.length - a.name.length
    );
    const matchedProd =
      sortedProds.find((p) => norm(p.code) === pCodeLower) ||
      sortedProds.find((p) => pNameLower && pNameLower.includes(norm(p.name)));
    if (matchedProd) resolvedProdId = String(matchedProd.id);
  }
  if (resolvedProdId) next.productId = resolvedProdId;

  let resolvedMatId = next.materialId;
  if (!resolvedMatId && resolvedProdId && Array.isArray(catalog.materials)) {
    const matText = norm(
      next.fallbackMaterial || next.fallbackName || (isFirstItem ? order?.material : "")
    );
    const prodMats = catalog.materials.filter(
      (m) => String(m.product_id) === resolvedProdId
    );
    const matchedMat =
      prodMats.find((m) => norm(m.name) === norm(next.fallbackMaterial)) ||
      prodMats.find((m) => matText && matText.includes(norm(m.name))) ||
      (prodMats.length === 1 ? prodMats[0] : null);
    if (matchedMat) resolvedMatId = String(matchedMat.id);
  }
  if (resolvedMatId) next.materialId = resolvedMatId;

  let resolvedColId = next.colorId;
  if (!resolvedColId && next.fallbackColor && Array.isArray(catalog.colors)) {
    const rawColor = norm(next.fallbackColor);
    const matchedCol =
      catalog.colors.find((c) => norm(c.name) === rawColor) ||
      catalog.colors.find((c) => rawColor && rawColor.includes(norm(c.name)));
    if (matchedCol) resolvedColId = String(matchedCol.id);
  }
  if (resolvedColId) next.colorId = resolvedColId;

  let resolvedSleeveId = next.sleeveTypeId;
  const rawSleeve = norm(next.fallbackSleeve);
  if (!resolvedSleeveId && rawSleeve && Array.isArray(catalog.sleeveCatalog)) {
    if (rawSleeve === "none" || rawSleeve === "-") {
      const noneSlv = catalog.sleeveCatalog.find((s) => norm(s.name) === "none");
      resolvedSleeveId = noneSlv ? String(noneSlv.id) : "none";
    } else {
      const matchedSlv = catalog.sleeveCatalog.find(
        (s) => norm(s.name) === rawSleeve
      );
      if (matchedSlv) resolvedSleeveId = String(matchedSlv.id);
    }
  }
  if (resolvedSleeveId) next.sleeveTypeId = resolvedSleeveId;

  const rawPos = norm(next.printPosition);
  const prodCode = catalog.products?.find(
    (p) => String(p.id) === resolvedProdId
  )?.code;
  if (Array.isArray(catalog.printConfigs)) {
    const matchedCfg =
      catalog.printConfigs.find(
        (cfg) => next.printConfigId && String(cfg.id) === String(next.printConfigId)
      ) ||
      catalog.printConfigs.find(
        (cfg) =>
          (!prodCode || cfg.product_code === prodCode) &&
          norm(cfg.code) === rawPos
      );

    if (matchedCfg) {
      next.printConfigId = String(matchedCfg.id);
      next.printPosition = matchedCfg.code;
      if (matchedCfg.custom_method && !next.method) {
        next.method = matchedCfg.custom_method;
      }
    }
  }

  return next;
}

export default function EditOrderModal(props) {
  const { isOpen, order } = props;

  return (
    <EditOrderModalForm
      key={`${isOpen}:${order?.id || ""}:${order?.items?.length || 0}`}
      {...props}
    />
  );
}

function EditOrderModalForm({
  isOpen,
  onClose,
  order,
  onSaveOrder,
}) {
  const [customer, setCustomer] = useState(order?.customer || "");
  const [contact, setContact] = useState(order?.contact || "");
  const [phone, setPhone] = useState(order?.phone || "");
  const [address, setAddress] = useState(order?.address || "");

  const [orderItems, setOrderItems] = useState(() => {
    if (Array.isArray(order?.items) && order.items.length > 0) {
      return order.items.map((it, idx) => buildInitialItemDraft(it, order, idx));
    }
    return [buildInitialItemDraft({}, order, 0)];
  });
  const [activeItemIndex, setActiveItemIndex] = useState(0);

  const safeActiveIndex = Math.min(
    activeItemIndex,
    Math.max(0, orderItems.length - 1)
  );
  const activeItem = orderItems[safeActiveIndex] || orderItems[0];

  const [deadline, setDeadline] = useState(order?.deadline || "");
  const [notes, setNotes] = useState(order?.notes || "");

  const [discountInput, setDiscountInput] = useState(() => {
    const initial = Number(order?.discount) || 0;
    return initial > 0 ? String(initial) : "";
  });
  const [discountNote, setDiscountNote] = useState(order?.discountNote || "");
  const [showPositionGuide, setShowPositionGuide] = useState(false);
  const [formError, setFormError] = useState("");
  const [saving, setSaving] = useState(false);
  const [catalog, setCatalog] = useState(null);

  const updateItemAt = useCallback((index, updater) => {
    setOrderItems((prev) =>
      prev.map((item, idx) => {
        if (idx !== index) return item;
        return typeof updater === "function" ? updater(item) : { ...item, ...updater };
      })
    );
  }, []);

  useEffect(() => {
    if (!isOpen || !order) return;
    let isMounted = true;

    orderApi
      .getCatalog()
      .then((data) => {
        if (!isMounted || !data) return;
        setCatalog(data);
        setOrderItems((prev) =>
          prev.map((item, idx) =>
            resolveItemFromCatalog(item, data, order, idx === 0)
          )
        );
      })
      .catch(() => {});

    return () => {
      isMounted = false;
    };
  }, [isOpen, order]);

  const handleAddItem = () => {
    const nextDraft = createEmptyItemDraft(orderItems.length);
    setOrderItems((prev) => {
      const updated = [...prev, nextDraft];
      setActiveItemIndex(updated.length - 1);
      return updated;
    });
  };

  const handleRemoveItem = (indexToRemove) => {
    if (orderItems.length <= 1) return;
    setOrderItems((prev) => {
      const updated = prev.filter((_, idx) => idx !== indexToRemove);
      setActiveItemIndex((curr) => Math.max(0, Math.min(curr, updated.length - 1)));
      return updated;
    });
  };

  const activeProductId = activeItem?.productId || "";
  const activeMaterialId = activeItem?.materialId || "";
  const activeFallbackMaterial = activeItem?.fallbackMaterial || "";
  const activeColorId = activeItem?.colorId || "";
  const activeSleeveTypeId = activeItem?.sleeveTypeId || "";
  const activeMethod = activeItem?.method || "";
  const activeQuantities = activeItem?.quantities;

  const selectedProduct = useMemo(
    () =>
      catalog?.products?.find(
        (row) => String(row.id) === String(activeProductId)
      ),
    [catalog, activeProductId]
  );

  const availableMaterials = useMemo(() => {
    const list = (catalog?.materials || []).filter(
      (row) => String(row.product_id) === String(activeProductId)
    );
    if (
      activeMaterialId &&
      !list.some((m) => String(m.id) === String(activeMaterialId)) &&
      activeFallbackMaterial
    ) {
      return [
        {
          id: activeMaterialId,
          name: activeFallbackMaterial,
          product_id: activeProductId,
        },
        ...list,
      ];
    }
    return list;
  }, [catalog, activeProductId, activeMaterialId, activeFallbackMaterial]);

  const selectedMaterial = useMemo(
    () =>
      availableMaterials.find(
        (row) => String(row.id) === String(activeMaterialId)
      ),
    [availableMaterials, activeMaterialId]
  );

  const availableColors = useMemo(() => {
    const ids = new Set(
      (catalog?.productColors || [])
        .filter((row) => String(row.product_id) === String(activeProductId))
        .map((row) => row.color_id)
    );
    const filtered = (catalog?.colors || []).filter((row) => ids.has(row.id));
    if (
      activeColorId &&
      !filtered.some((c) => String(c.id) === String(activeColorId)) &&
      catalog?.colors
    ) {
      const extra = catalog.colors.find(
        (c) => String(c.id) === String(activeColorId)
      );
      if (extra) return [extra, ...filtered];
    }
    return filtered;
  }, [catalog, activeProductId, activeColorId]);

  const selectedColor = useMemo(
    () =>
      availableColors.find(
        (row) => String(row.id) === String(activeColorId)
      ),
    [availableColors, activeColorId]
  );

  const availableSleeves = useMemo(() => {
    const productCode = selectedProduct?.code;
    const clothing = ["KAOS", "POLO", "JERSEY"].includes(productCode);
    const activeSleeveIds = new Set(
      (catalog?.availableSizes || [])
        .filter(
          (row) =>
            String(row.product_id) === String(activeProductId) &&
            String(row.material_id) === String(activeMaterialId)
        )
        .map((row) => String(row.sleeve_type_id || "none"))
    );

    return (catalog?.sleeveCatalog || [])
      .filter((row) => {
        if (!clothing) return ["None", "lainnya"].includes(row.name);
        if (["POLO", "JERSEY"].includes(productCode) && row.name.includes("Anak")) {
          return false;
        }
        return !["None", "NA"].includes(row.name);
      })
      .map((row) => {
        const idVal =
          row.name === "None"
            ? activeSleeveIds.has(String(row.id))
              ? String(row.id)
              : "none"
            : String(row.id);
        return {
          id: idVal,
          name: row.name,
          unavailable: activeSleeveIds.size > 0 && !activeSleeveIds.has(idVal),
        };
      });
  }, [catalog, selectedProduct, activeProductId, activeMaterialId]);

  const selectedSleeve = useMemo(
    () =>
      availableSleeves.find(
        (row) => String(row.id) === String(activeSleeveTypeId)
      ),
    [availableSleeves, activeSleeveTypeId]
  );

  const availableMethods = useMemo(() => {
    const productCode = selectedProduct?.code;
    if (!productCode || !catalog?.printConfigs) return [];
    const list = [
      ...new Set(
        catalog.printConfigs
          .filter((row) => row.product_code === productCode)
          .map((row) => row.custom_method)
      ),
    ];
    if (activeMethod && !list.includes(activeMethod)) {
      list.unshift(activeMethod);
    }
    return list;
  }, [catalog, selectedProduct, activeMethod]);

  const availablePrintConfigs = useMemo(() => {
    const productCode = selectedProduct?.code;
    if (!productCode || !catalog?.printConfigs) return [];
    return catalog.printConfigs.filter(
      (row) =>
        row.product_code === productCode &&
        (!activeMethod || row.custom_method === activeMethod)
    );
  }, [catalog, selectedProduct, activeMethod]);

  const availableSizes = useMemo(() => {
    const unique = new Map();

    if (activeProductId && activeMaterialId && catalog?.availableSizes) {
      for (const row of catalog.availableSizes) {
        const matchesProdMat =
          String(row.product_id) === String(activeProductId) &&
          String(row.material_id) === String(activeMaterialId);
        const matchesSleeve =
          !activeSleeveTypeId ||
          String(row.sleeve_type_id || "none") === String(activeSleeveTypeId);

        if (matchesProdMat && matchesSleeve) {
          unique.set(row.size_code, row);
        }
      }
    }

    for (const existingCode of Object.keys(activeQuantities || {})) {
      if (!unique.has(existingCode)) {
        const fallbackSize = (catalog?.sizes || []).find(
          (s) => s.code === existingCode
        );
        unique.set(existingCode, {
          size_id: fallbackSize?.id || existingCode,
          size_code: existingCode,
          sort_order: fallbackSize?.sort_order ?? 999,
        });
      }
    }

    return [...unique.values()].sort(
      (a, b) =>
        (a.sort_order ?? 999) - (b.sort_order ?? 999) ||
        a.size_code.localeCompare(b.size_code)
    );
  }, [
    catalog,
    activeProductId,
    activeMaterialId,
    activeSleeveTypeId,
    activeQuantities,
  ]);

  const handleProductChange = (nextProductId) => {
    const mats = (catalog?.materials || []).filter(
      (row) => String(row.product_id) === String(nextProductId)
    );
    const nextMaterialId = mats.length === 1 ? String(mats[0].id) : "";
    const nextSleeveId = resolveDefaultSleeveId(catalog, nextProductId, nextMaterialId);
    updateItemAt(safeActiveIndex, {
      productId: nextProductId,
      materialId: nextMaterialId,
      colorId: "",
      sleeveTypeId: nextSleeveId,
      method: "",
      printConfigId: "",
      printPosition: "",
      quantities: {},
      manualUnitPrice: "",
      priceOverrideReason: "",
      sizeUnitPrices: {},
    });
  };

  const handleMaterialChange = (nextMaterialId) => {
    updateItemAt(safeActiveIndex, (curr) => {
      let nextSleeve = curr.sleeveTypeId;
      if (
        catalog?.availableSizes &&
        curr.productId &&
        nextMaterialId &&
        curr.sleeveTypeId
      ) {
        const validSleeves = new Set(
          catalog.availableSizes
            .filter(
              (row) =>
                String(row.product_id) === String(curr.productId) &&
                String(row.material_id) === String(nextMaterialId)
            )
            .map((row) => String(row.sleeve_type_id || "none"))
        );
        if (validSleeves.size > 0 && !validSleeves.has(String(curr.sleeveTypeId))) {
          nextSleeve = resolveDefaultSleeveId(catalog, curr.productId, nextMaterialId);
        }
      } else if (!nextSleeve && curr.productId && nextMaterialId) {
        nextSleeve = resolveDefaultSleeveId(catalog, curr.productId, nextMaterialId);
      }
      return { ...curr, materialId: nextMaterialId, sleeveTypeId: nextSleeve };
    });
  };

  const handlePrintConfigChange = (nextConfigId) => {
    const cfg = (catalog?.printConfigs || []).find(
      (row) => String(row.id) === String(nextConfigId)
    );
    updateItemAt(safeActiveIndex, {
      printConfigId: nextConfigId,
      printPosition: cfg?.code || "",
    });
  };

  const computeSingleItemSummary = useCallback(
    (itemDraft) => {
      if (!itemDraft) {
        return {
          qty: 0,
          tier: "SATUAN",
          subtotal: 0,
          hasRulePrice: false,
          hasSavedPrice: false,
          hasMissingPrice: false,
          isManual: false,
        };
      }
      const prod = catalog?.products?.find(
        (row) => String(row.id) === String(itemDraft.productId)
      );
      const itemQty = Object.values(itemDraft.quantities || {}).reduce(
        (sum, q) => sum + (Number(q) || 0),
        0
      );
      const minGrosir = Number(prod?.min_grosir_qty || Infinity);
      const tier = itemQty >= minGrosir ? "GROSIR" : "SATUAN";

      const hasManualInput =
        itemDraft.manualUnitPrice !== "" && itemDraft.manualUnitPrice != null;
      if (hasManualInput) {
        const manualUnit = Number(itemDraft.manualUnitPrice);
        const validUnit = Number.isFinite(manualUnit) && manualUnit >= 0 ? manualUnit : 0;
        return {
          qty: itemQty,
          tier,
          subtotal: validUnit * itemQty,
          hasRulePrice: true,
          hasSavedPrice: false,
          hasMissingPrice: false,
          isManual: true,
        };
      }

      let itemSubtotal = 0;
      let hasRulePrice = false;
      let hasSavedPrice = false;
      let hasMissingPrice = false;

      if (catalog?.priceRules && itemDraft.productId && itemDraft.materialId && itemQty > 0) {
        for (const [szCode, rawQty] of Object.entries(itemDraft.quantities || {})) {
          const q = Number(rawQty) || 0;
          if (q <= 0) continue;

          const sizeRow =
            (catalog?.availableSizes || []).find(
              (s) =>
                String(s.product_id) === String(itemDraft.productId) &&
                String(s.material_id) === String(itemDraft.materialId) &&
                String(s.sleeve_type_id || "none") ===
                  String(itemDraft.sleeveTypeId || "none") &&
                s.size_code === szCode
            ) ||
            (catalog?.sizes || []).find((s) => s.code === szCode);

          const rule = sizeRow
            ? catalog.priceRules.find(
                (r) =>
                  String(r.product_id) === String(itemDraft.productId) &&
                  String(r.material_id) === String(itemDraft.materialId) &&
                  String(r.sleeve_type_id || "none") ===
                    String(itemDraft.sleeveTypeId || "none") &&
                  String(r.size_id) === String(sizeRow.size_id ?? sizeRow.id) &&
                  String(r.print_config_id ?? "") ===
                    String(itemDraft.printConfigId ?? "") &&
                  r.price_tier === tier
              )
            : null;

          if (rule) {
            hasRulePrice = true;
            itemSubtotal += Number(rule.selling_price) * q;
          } else if (itemDraft.sizeUnitPrices?.[szCode] != null) {
            hasSavedPrice = true;
            itemSubtotal += Number(itemDraft.sizeUnitPrices[szCode]) * q;
          } else {
            hasMissingPrice = true;
          }
        }
      }

      return {
        qty: itemQty,
        tier,
        subtotal: itemSubtotal,
        hasRulePrice,
        hasSavedPrice,
        hasMissingPrice,
        isManual: false,
      };
    },
    [catalog]
  );

  const activeItemPricing = useMemo(
    () => computeSingleItemSummary(activeItem),
    [computeSingleItemSummary, activeItem]
  );

  const pricing = useMemo(() => {
    let totalQty = 0;
    let calculatedSubtotal = 0;
    let anyResolved = false;

    for (const itemDraft of orderItems) {
      const summary = computeSingleItemSummary(itemDraft);
      totalQty += summary.qty;
      calculatedSubtotal += summary.subtotal;
      if (summary.hasRulePrice || summary.hasSavedPrice || summary.isManual) {
        anyResolved = true;
      }
    }

    const baseSubtotal =
      catalog && (anyResolved || calculatedSubtotal > 0)
        ? calculatedSubtotal
        : Number(order?.subtotal) ||
          (Number(order?.total) || 0) + (Number(order?.discount) || 0);

    const numericDiscount = Number(discountInput) || 0;
    const validDiscount = Math.min(Math.max(0, numericDiscount), baseSubtotal);
    const additionalCost = Number(order?.additionalCost ?? order?.additional_cost) || 0;
    const newTotal = Math.max(0, baseSubtotal - validDiscount) + additionalCost;
    const totalPaid =
      order?.totalPaid != null
        ? Number(order.totalPaid)
        : order?.dpPaid != null
        ? Number(order.dpPaid)
        : Math.round((Number(order?.total) || newTotal) * 0.5);
    const remaining = Math.max(0, newTotal - totalPaid);

    return {
      qty: totalQty,
      tier: activeItemPricing.tier,
      subtotal: baseSubtotal,
      discount: validDiscount,
      newTotal,
      totalPaid,
      remaining,
    };
  }, [
    orderItems,
    computeSingleItemSummary,
    catalog,
    order,
    discountInput,
    activeItemPricing.tier,
  ]);

  const handleDiscountChange = (e) => {
    const rawDigits = e.target.value.replace(/\D/g, "");
    const cleaned = rawDigits.replace(/^0+(?=\d)/, "");
    setDiscountInput(cleaned);
  };

  const applyQuickDiscount = (type, value) => {
    if (type === "nominal") {
      setDiscountInput(String(value));
    } else if (type === "percent") {
      setDiscountInput(String(Math.round((pricing.subtotal * value) / 100)));
    }
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;
    setFormError("");

    for (let i = 0; i < orderItems.length; i += 1) {
      const itemDraft = orderItems[i];
      if (!itemDraft.productId || !itemDraft.materialId) {
        setActiveItemIndex(i);
        setFormError(
          `Item #${i + 1}: Jenis produk dan bahan/varian wajib dipilih.`
        );
        return;
      }
      const itemQty = Object.values(itemDraft.quantities || {}).reduce(
        (sum, q) => sum + (Number(q) || 0),
        0
      );
      if (itemQty < 1) {
        setActiveItemIndex(i);
        setFormError(
          `Item #${i + 1}: Isi kuantitas minimal 1 pcs pada salah satu ukuran.`
        );
        return;
      }
      if (
        itemDraft.printPosition === "A.custom" &&
        !String(itemDraft.customPositionDetail || "").trim()
      ) {
        setActiveItemIndex(i);
        setFormError(
          `Item #${i + 1}: Isi detail posisi cetak kustom terlebih dahulu.`
        );
        return;
      }
      const hasManualInput =
        itemDraft.manualUnitPrice !== "" && itemDraft.manualUnitPrice != null;
      const itemSummary = computeSingleItemSummary(itemDraft);
      if (hasManualInput) {
        const parsedManual = Number(itemDraft.manualUnitPrice);
        if (
          !Number.isFinite(parsedManual) ||
          parsedManual < 0 ||
          !String(itemDraft.priceOverrideReason || "").trim()
        ) {
          setActiveItemIndex(i);
          setFormError(
            `Item #${i + 1}: Harga satuan manual dan alasan penyesuaian wajib diisi.`
          );
          return;
        }
      } else if (itemSummary.hasMissingPrice) {
        setActiveItemIndex(i);
        setFormError(
          `Item #${i + 1}: Harga katalog untuk kombinasi ini belum tersedia. Isi harga satuan manual beserta alasannya.`
        );
        return;
      }
    }

    const combinedSizesMap = {};
    const serializedItems = orderItems.map((itemDraft) => {
      const prod = catalog?.products?.find(
        (row) => String(row.id) === String(itemDraft.productId)
      );
      const mats = (catalog?.materials || []).filter(
        (row) => String(row.product_id) === String(itemDraft.productId)
      );
      const mat = mats.find(
        (row) => String(row.id) === String(itemDraft.materialId)
      );
      const col = (catalog?.colors || []).find(
        (row) => String(row.id) === String(itemDraft.colorId)
      );
      const slv = (catalog?.sleeveCatalog || []).find(
        (row) => String(row.id) === String(itemDraft.sleeveTypeId)
      );
      const cfg = (catalog?.printConfigs || []).find(
        (row) => String(row.id) === String(itemDraft.printConfigId)
      );

      const resolvedPrintCode = cfg?.code || itemDraft.printPosition || "A1";
      const isCustomPos = resolvedPrintCode === "A.custom";

      const cleanQuantities = {};
      const sizeBreakdown = {};
      let itemTotalQty = 0;
      for (const [sz, rawQty] of Object.entries(itemDraft.quantities || {})) {
        const q = Number(rawQty) || 0;
        if (q > 0) {
          cleanQuantities[sz] = q;
          sizeBreakdown[sz] = { qty: q, surcharge: 0 };
          itemTotalQty += q;
          combinedSizesMap[sz] = (combinedSizesMap[sz] || 0) + q;
        }
      }

      const itemSummary = computeSingleItemSummary(itemDraft);
      const hasManualInput =
        itemDraft.manualUnitPrice !== "" && itemDraft.manualUnitPrice != null;

      return {
        ...(itemDraft.id ? { id: itemDraft.id } : {}),
        ...(itemDraft.row_ids?.length ? { row_ids: itemDraft.row_ids } : {}),
        product_id: Number(itemDraft.productId),
        product_code: prod?.code || itemDraft.product_code || "",
        product_name: prod?.name || itemDraft.fallbackName || "Produk Custom",
        productName: prod
          ? `${prod.name}${mat ? ` ${mat.name}` : ""}`
          : itemDraft.fallbackName || "-",
        material_id: Number(itemDraft.materialId),
        material: mat?.name || itemDraft.fallbackMaterial || "-",
        color_id: itemDraft.colorId ? Number(itemDraft.colorId) : null,
        color_name: col?.name || itemDraft.fallbackColor || "Standar",
        color: col?.name || itemDraft.fallbackColor || "Standar",
        sleeve_type_id:
          itemDraft.sleeveTypeId && itemDraft.sleeveTypeId !== "none"
            ? Number(itemDraft.sleeveTypeId)
            : null,
        sleeve_type:
          slv?.name ||
          (itemDraft.sleeveTypeId === "none"
            ? "None"
            : itemDraft.fallbackSleeve || "Short Sleeve"),
        custom_method: itemDraft.method.trim(),
        method: itemDraft.method.trim(),
        print_config_id: itemDraft.printConfigId
          ? Number(itemDraft.printConfigId)
          : null,
        print_code: resolvedPrintCode,
        print_position: resolvedPrintCode,
        printPosition: resolvedPrintCode,
        print_details: isCustomPos
          ? itemDraft.customPositionDetail.trim() || "posisi kustom lainnya"
          : cfg?.print_details || resolvedPrintCode,
        customPosition: isCustomPos
          ? itemDraft.customPositionDetail.trim() || "posisi kustom lainnya"
          : cfg?.print_details || resolvedPrintCode,
        custom_print_notes: itemDraft.custom_print_notes || "",
        design_size: itemDraft.design_size || null,
        design_link: itemDraft.design_link || null,
        manual_unit_price: hasManualInput ? Number(itemDraft.manualUnitPrice) : "",
        price_override_reason: hasManualInput
          ? itemDraft.priceOverrideReason.trim()
          : "",
        quantities: cleanQuantities,
        size_breakdown: sizeBreakdown,
        total_qty: itemTotalQty,
        quantity: itemTotalQty,
        subtotal: itemSummary.subtotal,
      };
    });

    const formattedSizes = Object.entries(combinedSizesMap)
      .filter(([, q]) => q > 0)
      .map(([sz, q]) => `${sz} (${q})`)
      .join(", ");

    const firstSerialized = serializedItems[0] || {};

    const updatedOrder = {
      ...order,
      customer: customer.trim(),
      contact: contact.trim(),
      phone: phone.trim(),
      address: address.trim(),
      items: serializedItems,
      product_id: firstSerialized.product_id,
      material_id: firstSerialized.material_id,
      color_id: firstSerialized.color_id,
      sleeve_type_id: firstSerialized.sleeve_type_id || "none",
      print_config_id: firstSerialized.print_config_id,
      quantities: firstSerialized.quantities || {},
      productName: firstSerialized.productName || order?.productName || "-",
      material: firstSerialized.material || order?.material || "-",
      color: firstSerialized.color || order?.color || "Standar",
      sleeve: firstSerialized.sleeve_type || order?.sleeve || "Short Sleeve",
      sleeveType: firstSerialized.sleeve_type || order?.sleeveType || "Short Sleeve",
      method: firstSerialized.method || order?.method || "",
      sizes: formattedSizes,
      quantity: pricing.qty,
      printPosition: firstSerialized.printPosition || "A1",
      customPosition: firstSerialized.customPosition || "",
      deadline: deadline.trim(),
      notes: notes.trim(),
      subtotal: pricing.subtotal,
      discount: pricing.discount,
      discountNote: discountNote.trim(),
      total: pricing.newTotal,
      dpPaid: pricing.totalPaid,
    };

    try {
      setSaving(true);
      await Promise.resolve(onSaveOrder?.(updatedOrder));
    } catch (err) {
      setFormError(err?.message || "Gagal menyimpan perubahan pesanan.");
    } finally {
      setSaving(false);
    }
  };

  const bannerTitle = selectedProduct
    ? `${selectedProduct.name}${selectedMaterial ? ` ${selectedMaterial.name}` : ""}`
    : activeItem?.fallbackName || order?.productName || "Produk Pesanan";
  const bannerColor = selectedColor?.name || activeItem?.fallbackColor || "-";
  const bannerSleeve =
    selectedSleeve?.name ||
    (activeItem?.sleeveTypeId === "none"
      ? "None"
      : activeItem?.fallbackSleeve || "-");

  return (
    <AnimatePresence>
      {isOpen && order && (
        <motion.div
          className="edit-modal-backdrop"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          exit={{ opacity: 0 }}
          transition={{ duration: 0.2 }}
          onClick={() => !saving && onClose()}
        >
          <motion.div
            className="edit-modal-container"
            initial={{ opacity: 0, y: 18, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ type: "spring", stiffness: 360, damping: 28 }}
            onClick={(e) => e.stopPropagation()}
          >
            {/* HEADER */}
            <div className="edit-modal-header">
              <div className="edit-modal-title-group">
                <div className="edit-modal-icon">
                  <Pencil size={16} />
                </div>
                <div>
                  <h2>Edit Detail Pesanan</h2>
                  <p>
                    Perbarui informasi pelanggan, rincian produk, kuantitas per
                    ukuran, dan penyesuaian diskon pesanan{" "}
                    <span>{order.id}</span>
                  </p>
                </div>
              </div>

              <button
                type="button"
                className="edit-modal-close"
                onClick={onClose}
                disabled={saving}
                aria-label="Tutup modal"
              >
                <X size={16} />
              </button>
            </div>

            {/* BODY FORM */}
            <form onSubmit={handleSubmit} className="edit-modal-body">
              {/* 1. INFORMASI PELANGGAN */}
              <div className="edit-section">
                <div className="edit-section-title">
                  <span className="edit-step-badge">1</span>
                  <span>INFORMASI PELANGGAN</span>
                </div>

                <div className="edit-grid-2">
                  <div className="edit-field">
                    <label>Perusahaan / Instansi</label>
                    <input
                      type="text"
                      value={customer}
                      onChange={(e) => setCustomer(e.target.value)}
                      required
                    />
                  </div>

                  <div className="edit-field">
                    <label>Nama Kontak Pemesan</label>
                    <input
                      type="text"
                      value={contact}
                      onChange={(e) => setContact(e.target.value)}
                      required
                    />
                  </div>
                </div>

                <div className="edit-field" style={{ marginTop: "12px" }}>
                  <label>Nomor WhatsApp</label>
                  <input
                    type="text"
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    required
                  />
                </div>

                <div className="edit-field" style={{ marginTop: "12px" }}>
                  <label>Alamat Pengiriman</label>
                  <input
                    type="text"
                    value={address}
                    onChange={(e) => setAddress(e.target.value)}
                    required
                  />
                </div>
              </div>

              {/* 2. RINCIAN ITEM & SPESIFIKASI PESANAN */}
              <div className="edit-section">
                <div className="edit-section-title">
                  <span className="edit-step-badge">2</span>
                  <span>
                    RINCIAN ITEM &amp; SPESIFIKASI PESANAN ({orderItems.length}{" "}
                    ITEM)
                  </span>
                </div>

                {/* SWITCHER MULTI-ITEM */}
                <div
                  style={{
                    display: "flex",
                    flexWrap: "wrap",
                    gap: "8px",
                    alignItems: "center",
                    marginBottom: "12px",
                  }}
                >
                  {orderItems.map((itemDraft, idx) => {
                    const isSelected = idx === safeActiveIndex;
                    const itemProd = catalog?.products?.find(
                      (p) => String(p.id) === String(itemDraft.productId)
                    );
                    const label =
                      itemProd?.name ||
                      itemDraft.fallbackName ||
                      `Produk ${idx + 1}`;
                    const itemQty = Object.values(
                      itemDraft.quantities || {}
                    ).reduce((sum, q) => sum + (Number(q) || 0), 0);

                    return (
                      <div
                        key={itemDraft.key}
                        style={{
                          display: "inline-flex",
                          alignItems: "center",
                          gap: "6px",
                          padding: "6px 10px",
                          borderRadius: "8px",
                          border: isSelected
                            ? "1.5px solid #2f89c9"
                            : "1px solid #d1d5db",
                          background: isSelected ? "#eff6ff" : "#ffffff",
                          color: isSelected ? "#1d4ed8" : "#374151",
                          fontSize: "12px",
                          fontWeight: isSelected ? 700 : 500,
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => setActiveItemIndex(idx)}
                          style={{
                            background: "none",
                            border: "none",
                            padding: 0,
                            color: "inherit",
                            font: "inherit",
                            cursor: "pointer",
                          }}
                        >
                          #{idx + 1} {label} ({itemQty} pcs)
                        </button>

                        {orderItems.length > 1 && (
                          <button
                            type="button"
                            onClick={() => handleRemoveItem(idx)}
                            title={`Hapus item #${idx + 1}`}
                            aria-label={`Hapus item #${idx + 1}`}
                            style={{
                              background: "none",
                              border: "none",
                              padding: "2px",
                              color: "#dc2626",
                              cursor: "pointer",
                              display: "inline-flex",
                            }}
                          >
                            <Trash2 size={13} />
                          </button>
                        )}
                      </div>
                    );
                  })}

                  <button
                    type="button"
                    onClick={handleAddItem}
                    style={{
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "4px",
                      padding: "6px 10px",
                      borderRadius: "8px",
                      border: "1px dashed #2f89c9",
                      background: "#f8fafc",
                      color: "#2f89c9",
                      fontSize: "12px",
                      fontWeight: 600,
                      cursor: "pointer",
                    }}
                  >
                    <Plus size={13} />
                    <span>Tambah Item</span>
                  </button>
                </div>

                {/* KARTU RINGKASAN PRODUK AKTIF */}
                <div className="edit-product-banner">
                  <div className="edit-product-left">
                    <div className="edit-product-icon">
                      <Package size={18} />
                    </div>
                    <div>
                      <strong>{bannerTitle}</strong>
                      <p>
                        {activeItem?.method || "Sablon DTF"} • {bannerColor} •{" "}
                        {bannerSleeve}
                      </p>
                      <span>
                        Harga {activeItemPricing.tier.toLowerCase()} •{" "}
                        {activeItemPricing.qty} pcs (Total pesanan: {pricing.qty}{" "}
                        pcs)
                      </span>
                    </div>
                  </div>
                  <span className="edit-qty-pill">
                    {activeItemPricing.qty} pcs
                  </span>
                </div>

                {/* BARIS 1: Jenis Produk | Bahan / Varian */}
                <div className="edit-grid-2" style={{ marginTop: "14px" }}>
                  <div className="edit-field">
                    <label>Jenis Produk *</label>
                    <select
                      value={activeItem?.productId || ""}
                      onChange={(e) => handleProductChange(e.target.value)}
                      required
                    >
                      <option value="">Pilih jenis produk</option>
                      {(catalog?.products || []).map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="edit-field">
                    <label>Bahan / Varian Material *</label>
                    <select
                      value={activeItem?.materialId || ""}
                      onChange={(e) => handleMaterialChange(e.target.value)}
                      disabled={!activeItem?.productId}
                      required
                    >
                      <option value="">Pilih bahan / varian</option>
                      {availableMaterials.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.name}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* BARIS 2: Warna Katalog | Tipe Lengan | Metode Cetak */}
                <div className="edit-grid-3" style={{ marginTop: "12px" }}>
                  <div className="edit-field">
                    <label>Warna Katalog</label>
                    <select
                      value={activeItem?.colorId || ""}
                      onChange={(e) =>
                        updateItemAt(safeActiveIndex, { colorId: e.target.value })
                      }
                      disabled={!activeItem?.productId}
                    >
                      <option value="">
                        {availableColors.length
                          ? "Pilih warna"
                          : "Tidak tersedia"}
                      </option>
                      {availableColors.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.catalog_number
                            ? `${String(row.catalog_number).padStart(2, "0")} · `
                            : ""}
                          {row.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="edit-field">
                    <label>Tipe Lengan / Potongan</label>
                    <select
                      value={activeItem?.sleeveTypeId || ""}
                      onChange={(e) =>
                        updateItemAt(safeActiveIndex, {
                          sleeveTypeId: e.target.value,
                        })
                      }
                      disabled={!activeItem?.materialId}
                    >
                      <option value="">Pilih tipe lengan</option>
                      {availableSleeves.map((row) => (
                        <option
                          key={row.id}
                          value={row.id}
                          disabled={row.unavailable}
                        >
                          {row.unavailable
                            ? `${row.name} (ukuran tidak tersedia)`
                            : row.name}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="edit-field">
                    <label>Metode Cetak / Bordir</label>
                    <select
                      value={activeItem?.method || ""}
                      onChange={(e) =>
                        updateItemAt(safeActiveIndex, {
                          method: e.target.value,
                          printConfigId: "",
                          printPosition: "",
                        })
                      }
                      disabled={!activeItem?.productId}
                    >
                      <option value="">Pilih metode</option>
                      {availableMethods.map((m) => (
                        <option key={m} value={m}>
                          {m}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* BARIS 3: Posisi Cetak / Bordir */}
                <div className="edit-field" style={{ marginTop: "12px" }}>
                  <div className="edit-label-row">
                    <label>Posisi Sablon / Print Config (Katalog QA&apos;OS)</label>
                    <button
                      type="button"
                      className="edit-guide-btn"
                      onClick={() => setShowPositionGuide((prev) => !prev)}
                    >
                      <HelpCircle size={12} />
                      <span>Panduan Kode Posisi</span>
                    </button>
                  </div>

                  <div className="edit-sablon-select-box">
                    <span className="edit-sablon-code">
                      {activeItem?.printPosition || "-"}
                    </span>
                    <select
                      value={activeItem?.printConfigId || ""}
                      onChange={(e) => handlePrintConfigChange(e.target.value)}
                      disabled={!activeItem?.productId || !activeItem?.method}
                    >
                      <option value="">Pilih kode dan detail posisi</option>
                      {availablePrintConfigs.map((row) => (
                        <option key={row.id} value={row.id}>
                          {row.code} · {row.print_details}
                        </option>
                      ))}
                    </select>
                  </div>

                  {activeItem?.printPosition === "A.custom" && (
                    <div style={{ marginTop: "8px" }}>
                      <input
                        type="text"
                        value={activeItem?.customPositionDetail || ""}
                        onChange={(e) =>
                          updateItemAt(safeActiveIndex, {
                            customPositionDetail: e.target.value,
                          })
                        }
                        placeholder="Tulis detail titik cetak kustom (misal: Lengan kiri 8x8 cm + Tengkuk)"
                        required
                      />
                    </div>
                  )}

                  {showPositionGuide && (
                    <div className="edit-guide-popover">
                      <strong>Panduan Master Print Config QA&apos;OS:</strong>
                      <p>
                        A1–A3: Dada Kiri/Kanan (+ Punggung A4/A3) • A4–A6: Dada
                        Tengah (28x10, A4, A3) • A7–A9: Dada Tengah + Punggung
                        (A4/A3) • 1T–3T: Khusus Topi • 1S–2S: Khusus Tote Bag •
                        A.custom: Posisi kustom lainnya.
                      </p>
                    </div>
                  )}
                </div>

                {/* BARIS 4: KUANTITAS PER UKURAN */}
                <div className="edit-size-area" style={{ marginTop: "14px" }}>
                  <div className="edit-size-header">
                    <div>
                      <strong>Kuantitas per ukuran *</strong>
                      <small>
                        {activeItemPricing.isManual
                          ? "Menggunakan harga satuan manual."
                          : `Harga satuan otomatis menyesuaikan harga katalog (${
                              activeItemPricing.tier === "GROSIR"
                                ? "Harga Grosir"
                                : "Harga Satuan"
                            }).`}
                      </small>
                    </div>
                    <span className="edit-size-total-badge">
                      Item: {activeItemPricing.qty} pcs · Total: {pricing.qty} pcs
                    </span>
                  </div>

                  {availableSizes.length > 0 ? (
                    <div className="edit-size-grid">
                      {availableSizes.map((sz) => (
                        <label
                          key={sz.size_id}
                          className="edit-size-box"
                        >
                          <span>{sz.size_code}</span>
                          <input
                            type="number"
                            min="0"
                            step="1"
                            value={activeItem?.quantities?.[sz.size_code] || ""}
                            onChange={(e) =>
                              updateItemAt(safeActiveIndex, (curr) => ({
                                ...curr,
                                quantities: {
                                  ...(curr.quantities || {}),
                                  [sz.size_code]: e.target.value,
                                },
                              }))
                            }
                            placeholder="0"
                          />
                        </label>
                      ))}
                    </div>
                  ) : (
                    <div className="edit-empty-sizes">
                      Pilih jenis produk, bahan, dan tipe lengan untuk memuat
                      daftar ukuran katalog.
                    </div>
                  )}
                </div>

                {(activeItemPricing.hasMissingPrice ||
                  activeItem?.manualUnitPrice !== "") && (
                  <div className="edit-grid-2" style={{ marginTop: "12px" }}>
                    <div className="edit-field">
                      <label>Harga Satuan Manual (Rp) *</label>
                      <input
                        type="number"
                        min="0"
                        step="500"
                        value={activeItem?.manualUnitPrice ?? ""}
                        onChange={(e) =>
                          updateItemAt(safeActiveIndex, {
                            manualUnitPrice: e.target.value,
                          })
                        }
                        placeholder="Contoh: 75000"
                      />
                    </div>
                    <div className="edit-field">
                      <label>Alasan Penyesuaian Harga *</label>
                      <input
                        type="text"
                        value={activeItem?.priceOverrideReason ?? ""}
                        onChange={(e) =>
                          updateItemAt(safeActiveIndex, {
                            priceOverrideReason: e.target.value,
                          })
                        }
                        placeholder="Contoh: Posisi kustom / harga negosiasi"
                      />
                    </div>
                  </div>
                )}

                {/* DEADLINE */}
                <div
                  className="edit-field"
                  style={{ marginTop: "12px", maxWidth: "240px" }}
                >
                  <label>Deadline</label>
                  <input
                    type="text"
                    value={deadline}
                    onChange={(e) => setDeadline(e.target.value)}
                    placeholder="27 Nov 2026"
                  />
                </div>

                {/* CATATAN PESANAN */}
                <div className="edit-field" style={{ marginTop: "12px" }}>
                  <label>Catatan pesanan</label>
                  <textarea
                    rows={2}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder="Catatan produksi / sablon..."
                  />
                </div>
              </div>

              {/* 3. PENYESUAIAN DISKON & TAGIHAN */}
              <div className="edit-section">
                <div className="edit-section-title">
                  <span className="edit-step-badge">3</span>
                  <span>PENYESUAIAN DISKON &amp; TAGIHAN</span>
                </div>

                <div className="edit-subtotal-bar">
                  <span>Subtotal Produk ({pricing.qty} pcs)</span>
                  <strong>Rp {formatCurrency(pricing.subtotal)}</strong>
                </div>

                <div className="edit-field" style={{ marginTop: "12px" }}>
                  <div className="edit-label-row">
                    <label>Nominal Diskon (Rp)</label>
                    <div className="edit-quick-discounts">
                      <span>Opsi Cepat:</span>
                      <button
                        type="button"
                        onClick={() => applyQuickDiscount("nominal", 50000)}
                      >
                        50rb
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickDiscount("nominal", 100000)}
                      >
                        100rb
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickDiscount("percent", 5)}
                      >
                        5%
                      </button>
                      <button
                        type="button"
                        onClick={() => applyQuickDiscount("percent", 10)}
                      >
                        10%
                      </button>
                    </div>
                  </div>

                  <div className="edit-currency-input">
                    <span>Rp</span>
                    <input
                      type="text"
                      inputMode="numeric"
                      value={discountInput}
                      onChange={handleDiscountChange}
                      placeholder="0"
                    />
                  </div>
                </div>

                <div className="edit-field" style={{ marginTop: "12px" }}>
                  <label>Catatan / Alasan Diskon (Opsional)</label>
                  <input
                    type="text"
                    value={discountNote}
                    onChange={(e) => setDiscountNote(e.target.value)}
                    placeholder="Diskon negosiasi quotation / repeat order"
                  />
                </div>

                {/* BOX KALKULASI DINAMIS TAGIHAN */}
                <div className="edit-calc-box">
                  <span className="edit-calc-header">
                    KALKULASI DINAMIS TAGIHAN
                  </span>

                  <div className="edit-calc-row main">
                    <span>Total Tagihan Baru</span>
                    <strong>Rp {formatCurrency(pricing.newTotal)}</strong>
                  </div>

                  <div className="edit-calc-row sub">
                    <span>Total Pembayaran Diterima (Tetap)</span>
                    <span className="dp-green">
                      Rp {formatCurrency(pricing.totalPaid)}
                    </span>
                  </div>

                  <div className="edit-calc-divider" />

                  <div className="edit-calc-row balance">
                    <span>Sisa Pembayaran Pelunasan</span>
                    <strong>Rp {formatCurrency(pricing.remaining)}</strong>
                  </div>
                </div>
              </div>

              {formError && (
                <div
                  style={{
                    padding: "10px 14px",
                    borderRadius: "10px",
                    background: "#fef2f2",
                    border: "1px solid #fecaca",
                    color: "#b91c1c",
                    fontSize: "12px",
                    fontWeight: 600,
                  }}
                >
                  {formError}
                </div>
              )}

              {/* FOOTER BUTTONS */}
              <div className="edit-modal-footer">
                <button
                  type="button"
                  className="btn-edit-cancel"
                  onClick={onClose}
                  disabled={saving}
                >
                  Batal
                </button>
                <button
                  type="submit"
                  className="btn-edit-save"
                  disabled={saving}
                >
                  <Check size={15} />
                  {saving ? "Menyimpan..." : "Simpan Perubahan"}
                </button>
              </div>
            </form>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
}

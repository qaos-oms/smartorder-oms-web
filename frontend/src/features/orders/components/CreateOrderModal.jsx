import { useEffect, useMemo, useState } from "react";
import { motion } from "framer-motion";
import { Check, ChevronLeft, ChevronRight, ClipboardList, MessageSquareText, Pencil, Plus, Trash2, X } from "lucide-react";
import { orderApi } from "../../../services/orderService";
import "../../../styles/css/create-order-modal.css";

const STEPS = ["Pelanggan", "Produk", "Jadwal", "Ringkasan"];
const money = (value) => new Intl.NumberFormat("id-ID").format(value || 0);
const localToday = () => {
  const date = new Date();
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
};
const newItem = () => ({
  key: `${Date.now()}-${Math.random()}`,
  product_id: "",
  material_id: "",
  color_id: "",
  sleeve_type_id: "",
  custom_method: "",
  print_config_id: "",
  quantities: {},
  manual_unit_price: "",
  price_override_reason: "",
  print_position: "",
  design_link: "",
  design_size: "",
  custom_print_notes: "",
});

const normalizeLabel = (value) => String(value || "")
  .normalize("NFD")
  .replace(/[\u0300-\u036f]/g, "")
  .trim()
  .toLocaleLowerCase("id-ID");

function resolveExtractedProduct(catalog, value) {
  const label = normalizeLabel(value);
  let code = "";
  if (label.includes("polo")) code = "POLO";
  else if (label.includes("jersey")) code = "JERSEY";
  else if (label.includes("topi") || label.includes("hat")) code = "TOPI";
  else if (label.includes("tote") && /(zipper|resleting)/.test(label)) code = "TOTEBAG_ZIPPER";
  else if (label.includes("tote") && /(velcro|perekat)/.test(label)) code = "TOTEBAG_VELCRO";
  else if (label.includes("kaos") || label.includes("shirt")) code = "KAOS";
  return catalog?.products?.find((row) => row.code === code) || null;
}

function resolveExtractedSize(value) {
  const label = String(value || "").trim();
  const normalized = normalizeLabel(label).replace(/\s+/g, "");
  const sizeAliases = {
    xxl: "2XL", "2xl": "2XL", "xxl(2xl)": "2XL", "2xl(xxl)": "2XL",
    xxxl: "3XL", "3xl": "3XL", "xxxl(3xl)": "3XL", "3xl(xxxl)": "3XL",
    xxxxl: "4XL", "4xl": "4XL", "xxxxl(4xl)": "4XL", "4xl(xxxxl)": "4XL",
    xxxxxl: "5XL", "5xl": "5XL", "xxxxxl(5xl)": "5XL", "5xl(xxxxxl)": "5XL",
    allsize: "All Size", "all-size": "All Size",
    "25x35": "25x35 cm", "35x25": "25x35 cm", "25x35cm": "25x35 cm", "35x25cm": "25x35 cm",
    "30x35": "30x35 cm", "35x30": "30x35 cm", "30x35cm": "30x35 cm", "35x30cm": "30x35 cm",
    "30x40": "30x40 cm", "40x30": "30x40 cm", "30x40cm": "30x40 cm", "40x30cm": "30x40 cm",
    "35x40": "35x40 cm", "40x35": "35x40 cm", "35x40cm": "35x40 cm", "40x35cm": "35x40 cm",
  };
  return sizeAliases[normalized] || label.replace(/\s+/g, " ");
}

function getAvailableSleeveKeys(catalog, productId, materialId) {
  if (!productId || !materialId) return new Set();
  return new Set(
    (catalog?.availableSizes || [])
      .filter((row) => row.product_id === Number(productId)
        && row.material_id === Number(materialId))
      .map((row) => String(row.sleeve_type_id || "none"))
  );
}

function resolveNoneSleeveId(catalog, productId, materialId) {
  const noneRow = (catalog?.sleeveCatalog || []).find((row) => row.name === "None");
  const availableKeys = getAvailableSleeveKeys(catalog, productId, materialId);
  if (noneRow && (availableKeys.has(String(noneRow.id)) || !availableKeys.has("none"))) {
    return String(noneRow.id);
  }
  return "none";
}

function resolveDefaultSleeveId(catalog, productId, materialId) {
  if (!productId || !materialId) return "";
  const availableKeys = getAvailableSleeveKeys(catalog, productId, materialId);
  if (availableKeys.size === 1) return [...availableKeys][0];
  const productCode = catalog?.products?.find((row) => row.id === Number(productId))?.code;
  if (productCode && !["KAOS", "POLO", "JERSEY"].includes(productCode)) {
    return resolveNoneSleeveId(catalog, productId, materialId);
  }
  return "";
}

function mapExtractedOrder(data, catalog) {
  const warnings = [];
  const items = (data.items || []).map((source, index) => {
    const entry = newItem();
    const product = resolveExtractedProduct(catalog, source.product_type);
    if (product) entry.product_id = String(product.id);
    else warnings.push(`Jenis produk item ${index + 1} (${source.product_type || "tidak disebutkan"}) belum cocok dengan katalog.`);

    const materials = (catalog.materials || []).filter((row) => row.product_id === Number(entry.product_id));
    const materialAliases = { pe: "polyester" };
    const rawMaterial = normalizeLabel(source.material);
    const requestedMaterial = materialAliases[rawMaterial] || rawMaterial;
    const material = materials.find((row) => normalizeLabel(row.name) === requestedMaterial)
      || materials.find((row) => requestedMaterial && requestedMaterial.includes(normalizeLabel(row.name)))
      || (!requestedMaterial && materials.length === 1 ? materials[0] : null);
    if (material) entry.material_id = String(material.id);
    else if (source.material || product) warnings.push(`Bahan item ${index + 1} (${source.material || "belum disebutkan"}) perlu dipilih atau dicocokkan manual.`);

    const productCode = product?.code;
    const clothing = ["KAOS", "POLO", "JERSEY"].includes(productCode);
    if (!clothing) {
      entry.sleeve_type_id = resolveNoneSleeveId(catalog, entry.product_id, entry.material_id);
    } else {
      let sleeveLabel = String(source.sleeve_type || "").trim();
      if (normalizeLabel(sleeveLabel) === "raglan") sleeveLabel = "Raglan Short Sleeve";
      if (normalizeLabel(sleeveLabel) === "lengan pendek") sleeveLabel = "Short Sleeve";
      if (normalizeLabel(sleeveLabel) === "lengan panjang") sleeveLabel = "Long Sleeve";
      const sleeve = (catalog.sleeveCatalog || []).find((row) => normalizeLabel(row.name) === normalizeLabel(sleeveLabel));
      const availableSleeves = getAvailableSleeveKeys(catalog, entry.product_id, entry.material_id);
      if (sleeve) entry.sleeve_type_id = String(sleeve.id);
      else if (!sleeveLabel && availableSleeves.size === 1) entry.sleeve_type_id = [...availableSleeves][0];
      else warnings.push(`Tipe lengan item ${index + 1} (${source.sleeve_type || "tidak disebutkan"}) perlu ditinjau.`);
    }

    const colors = (catalog.colors || []).filter((row) =>
      (catalog.productColors || []).some((link) => link.product_id === Number(entry.product_id) && link.color_id === row.id));
    let requestedColor = normalizeLabel(source.color);
    const colorAliases = { navy: "navy tua", maroon: "merah maron", putih: "putih bersih", hitam: "hitam solid" };
    requestedColor = colorAliases[requestedColor] || requestedColor;
    const color = colors.find((row) => normalizeLabel(row.name) === requestedColor)
      || (productCode === "JERSEY" ? colors.find((row) => normalizeLabel(row.name) === "full print") : null);
    if (color) {
      entry.color_id = String(color.id);
      if (productCode === "JERSEY" && !source.color) {
        warnings.push(`Warna item ${index + 1} diisi Full Print mengikuti data katalog Jersey; tinjau kembali.`);
      }
    } else if (colors.length) {
      warnings.push(`Warna item ${index + 1} (${source.color || "tidak disebutkan"}) perlu dipilih manual.`);
    }

    const productConfigs = (catalog.printConfigs || []).filter((row) => row.product_code === productCode);
    const methodAliases = { bordir: "Bordir Komputer", sablon: "Sablon DTF" };
    const rawMethod = String(source.customization_type || "").trim();
    const requestedMethod = productCode === "JERSEY"
      ? "Jersey"
      : methodAliases[normalizeLabel(rawMethod)] || rawMethod;
    const method = productConfigs.find((row) => normalizeLabel(row.custom_method) === normalizeLabel(requestedMethod))?.custom_method;
    if (method) entry.custom_method = method;

    const configsForMethod = productConfigs.filter((row) => !entry.custom_method || row.custom_method === entry.custom_method);
    const requestedCode = productCode === "JERSEY" ? "FP" : String(source.customization_code || "").trim();
    const config = configsForMethod.find((row) => normalizeLabel(row.code).replace(/[^a-z0-9]/g, "")
      === normalizeLabel(requestedCode).replace(/[^a-z0-9]/g, ""))
      || (productCode === "JERSEY"
        ? configsForMethod.find((row) => normalizeLabel(row.code).replace(/[^a-z0-9]/g, "") === "fullprint")
        : null);
    if (config) {
      if (!entry.custom_method && config.custom_method) entry.custom_method = config.custom_method;
      entry.print_config_id = String(config.id);
      entry.print_position = config.code;
    } else if (configsForMethod.length) {
      warnings.push(`Kode posisi item ${index + 1} (${source.customization_code || "tidak disebutkan"}) belum cocok dengan konfigurasi cetak katalog.`);
    }
    if (!entry.custom_method && productConfigs.length) {
      warnings.push(`Metode item ${index + 1} (${source.customization_type || "tidak disebutkan"}) perlu dipilih manual.`);
    }

    const sizes = (catalog.availableSizes || []).filter((row) => row.product_id === Number(entry.product_id)
      && row.material_id === Number(entry.material_id)
      && String(row.sleeve_type_id || "none") === (entry.sleeve_type_id || "none"));
    const quantities = {};
    for (const sizeEntry of source.size_breakdown || []) {
      const sizeCode = resolveExtractedSize(sizeEntry.size);
      const available = sizes.find((row) => normalizeLabel(row.size_code).replace(/\s+/g, "")
        === normalizeLabel(sizeCode).replace(/\s+/g, ""));
      const quantity = Number(sizeEntry.quantity);
      if (available && Number.isInteger(quantity) && quantity > 0) {
        quantities[available.size_code] = String((Number(quantities[available.size_code]) || 0) + quantity);
      } else {
        warnings.push(`Ukuran ${sizeEntry.size || "tidak diketahui"} item ${index + 1} tidak tersedia pada kombinasi katalog terpilih; cek kuantitasnya manual.`);
      }
    }
    entry.quantities = quantities;
    if (!(source.size_breakdown || []).length) warnings.push(`Rincian ukuran item ${index + 1} belum disebutkan; isi kuantitas manual.`);
    return entry;
  });

  return { items, warnings };
}

function defaultForm() {
  return {
    customer_name: "",
    customer_institution: "",
    customer_whatsapp: "",
    shipping_address: "",
    shipping_info: "",
    raw_whatsapp_chat: "",
    items: [newItem()],
    order_date: localToday(),
    deadline: "",
    final_payment_due_date: "",
    priority: "normal",
    stock_status: "ready",
    notes: "",
    discount_amount: "0",
    additional_cost: "0",
    dp_target_amount: "",
  };
}

export default function CreateOrderModal({ onClose, onCreated }) {
  const [step, setStep] = useState(0);
  const [catalog, setCatalog] = useState(null);
  const [catalogError, setCatalogError] = useState("");
  const [form, setForm] = useState(defaultForm);
  const [error, setError] = useState("");
  const [inputMode, setInputMode] = useState("whatsapp");
  const [extractionNotice, setExtractionNotice] = useState("");
  const [extractionError, setExtractionError] = useState(false);
  const [extracting, setExtracting] = useState(false);
  const [showCustomerFields, setShowCustomerFields] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    let active = true;
    orderApi.getCatalog()
      .then((data) => { if (active) setCatalog(data); })
      .catch((err) => { if (active) setCatalogError(err.message || "Gagal memuat katalog."); });
    return () => { active = false; };
  }, []);

  useEffect(() => {
    const onKeyDown = (event) => { if (event.key === "Escape" && !saving) onClose?.(); };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose, saving]);

  const itemTotals = useMemo(() => (form.items || []).map((entry) => {
    const quantity = Object.values(entry.quantities).reduce((sum, qty) => sum + (Number(qty) || 0), 0);
    const product = catalog?.products?.find((row) => row.id === Number(entry.product_id));
    const tier = quantity >= Number(product?.min_grosir_qty || Infinity) ? "GROSIR" : "SATUAN";
    const total = Object.entries(entry.quantities).reduce((sum, [sizeCode, qtyValue]) => {
      const qty = Number(qtyValue) || 0;
      const size = catalog?.availableSizes?.find((row) => row.product_id === Number(entry.product_id)
        && row.material_id === Number(entry.material_id)
        && String(row.sleeve_type_id || "none") === (entry.sleeve_type_id || "none")
        && row.size_code === sizeCode);
      const rule = catalog?.priceRules?.find((row) => row.product_id === Number(entry.product_id)
        && row.material_id === Number(entry.material_id)
        && String(row.sleeve_type_id || "none") === (entry.sleeve_type_id || "none")
        && row.size_id === size?.size_id
        && String(row.print_config_id ?? "") === String(entry.print_config_id ?? "")
        && row.price_tier === tier);
      const unitPrice = entry.manual_unit_price !== "" ? Number(entry.manual_unit_price) || 0 : Number(rule?.selling_price) || 0;
      return sum + unitPrice * qty;
    }, 0);
    return { quantity, tier, total };
  }), [form.items, catalog]);

  const subtotal = itemTotals.reduce((sum, item) => sum + item.total, 0);
  const discount = Math.max(0, Number(form.discount_amount) || 0);
  const additionalCost = Math.max(0, Number(form.additional_cost) || 0);
  const totalAmount = Math.max(0, subtotal - discount) + additionalCost;
  const suggestedDp = Math.ceil(totalAmount * 0.5);

  const updateForm = (key, value) => setForm((current) => ({ ...current, [key]: value }));
  const updateItem = (index, key, value) => setForm((current) => ({
    ...current,
    items: current.items.map((entry, itemIndex) => itemIndex === index
      ? { ...entry, [key]: value }
      : entry),
  }));

  const handleProductChange = (index, productId) => {
    const materials = (catalog?.materials || []).filter((row) => row.product_id === Number(productId));
    const nextMaterialId = materials.length === 1 ? String(materials[0].id) : "";
    const nextSleeveId = resolveDefaultSleeveId(catalog, productId, nextMaterialId);
    setForm((current) => ({
      ...current,
      items: current.items.map((entry, itemIndex) => itemIndex === index
        ? {
            ...entry,
            product_id: productId,
            material_id: nextMaterialId,
            color_id: "",
            sleeve_type_id: nextSleeveId,
            custom_method: "",
            print_config_id: "",
            print_position: "",
            quantities: {},
          }
        : entry),
    }));
  };

  const handleMaterialChange = (index, materialId) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((entry, itemIndex) => itemIndex === index
        ? {
            ...entry,
            material_id: materialId,
            sleeve_type_id: resolveDefaultSleeveId(catalog, entry.product_id, materialId),
            quantities: {},
          }
        : entry),
    }));
  };

  const materialsFor = (entry) => (catalog?.materials || []).filter((row) => row.product_id === Number(entry.product_id));
  const variantsFor = (entry) => {
    const productCode = catalog?.products?.find((row) => row.id === Number(entry.product_id))?.code;
    const clothing = ["KAOS", "POLO", "JERSEY"].includes(productCode);
    const availableSleeves = getAvailableSleeveKeys(catalog, entry.product_id, entry.material_id);
    return (catalog?.sleeveCatalog || [])
      .filter((row) => {
        if (!clothing) return ["None", "lainnya"].includes(row.name);
        if (["POLO", "JERSEY"].includes(productCode) && row.name.includes("Anak")) return false;
        return !["None", "NA"].includes(row.name);
      })
      .map((row) => {
        const id = row.name === "None"
          ? (availableSleeves.has(String(row.id)) ? String(row.id) : "none")
          : String(row.id);
        return {
          id,
          name: row.name,
          unavailable: !availableSleeves.has(id),
        };
      });
  };
  const sizesFor = (entry) => {
    if (!entry.product_id || !entry.material_id || !entry.sleeve_type_id) return [];
    const unique = new Map();
    for (const row of catalog?.availableSizes || []) {
      if (row.product_id === Number(entry.product_id)
        && row.material_id === Number(entry.material_id)
        && String(row.sleeve_type_id || "none") === (entry.sleeve_type_id || "none")) {
        unique.set(row.size_id, row);
      }
    }
    return [...unique.values()].sort((a, b) => a.sort_order - b.sort_order || a.size_code.localeCompare(b.size_code));
  };
  const colorsFor = (entry) => {
    const ids = new Set((catalog?.productColors || []).filter((row) => row.product_id === Number(entry.product_id)).map((row) => row.color_id));
    return (catalog?.colors || []).filter((row) => ids.has(row.id));
  };
  const printConfigsFor = (entry) => (catalog?.printConfigs || []).filter((row) =>
    row.product_code === catalog?.products?.find((p) => p.id === Number(entry.product_id))?.code
    && (!entry.custom_method || row.custom_method === entry.custom_method));
  const methodsFor = (entry) => [...new Set((catalog?.printConfigs || [])
    .filter((row) => row.product_code === catalog?.products?.find((p) => p.id === Number(entry.product_id))?.code)
    .map((row) => row.custom_method))];

  const handlePrintConfigChange = (index, configId) => {
    const config = (catalog?.printConfigs || []).find((row) => String(row.id) === configId);
    updateItem(index, "print_config_id", configId);
    updateItem(index, "print_position", config?.code || "");
  };

  const handleAutoExtract = async () => {
    if (!form.raw_whatsapp_chat.trim()) {
      setExtractionNotice("Tempel percakapan pelanggan terlebih dahulu.");
      setExtractionError(true);
      return;
    }
    if (!catalog) {
      setExtractionNotice("Katalog belum siap dimuat. Tunggu sebentar lalu coba lagi.");
      setExtractionError(true);
      return;
    }

    setExtracting(true);
    setExtractionError(false);
    setExtractionNotice("");
    try {
      const extracted = await orderApi.extractOrderChat(form.raw_whatsapp_chat.trim());
      const mapped = mapExtractedOrder(extracted, catalog);
      if (!mapped.items.length) {
        setExtractionError(true);
        setExtractionNotice("AI tidak menemukan item pesanan. Periksa teks percakapan lalu coba lagi.");
        return;
      }
      const customer = extracted.customer_info || {};
      const requestedDeadline = /^\d{4}-\d{2}-\d{2}$/.test(extracted.deadline_requested || "")
        ? extracted.deadline_requested
        : "";
      setForm((current) => ({
        ...current,
        customer_name: customer.customer_name || current.customer_name,
        customer_institution: customer.company_name || current.customer_institution,
        customer_whatsapp: customer.phone_number || current.customer_whatsapp,
        shipping_address: customer.shipping_address || current.shipping_address,
        deadline: requestedDeadline || current.deadline,
        notes: extracted.notes || current.notes,
        items: mapped.items.length ? mapped.items : current.items,
      }));
      setShowCustomerFields(true);
      const details = mapped.warnings.length
        ? ` ${mapped.warnings.length} nilai perlu ditinjau: ${mapped.warnings.slice(0, 3).join(" ")}${mapped.warnings.length > 3 ? " …" : ""}`
        : " Periksa kembali hasil ekstraksi sebelum lanjut.";
      setExtractionNotice(`AI mengisi data pelanggan dan ${mapped.items.length} item.${details}`);
    } catch (err) {
      setExtractionError(true);
      setExtractionNotice(err.message || "Ekstraksi pesanan gagal. Coba lagi.");
    } finally {
      setExtracting(false);
    }
  };

  const validateStep = (stepIndex) => {
    if (stepIndex === 0 && (!form.customer_name.trim() || !form.customer_whatsapp.trim())) {
      return "Nama pemesan dan nomor WhatsApp wajib diisi.";
    }
    if (stepIndex === 1) {
      if (!form.items.length) return "Tambahkan minimal satu produk.";
      for (const [index, entry] of form.items.entries()) {
        const quantity = Object.values(entry.quantities).reduce((sum, qty) => sum + (Number(qty) || 0), 0);
        if (!entry.product_id || !entry.material_id || quantity < 1) return `Lengkapi produk, bahan, dan kuantitas item ${index + 1}.`;
        if (colorsFor(entry).length > 0 && !entry.color_id) return `Pilih warna katalog untuk item ${index + 1}.`;
        if (methodsFor(entry).length > 0 && !entry.custom_method) return `Pilih metode cetak atau bordir untuk item ${index + 1}.`;
        if (printConfigsFor(entry).length > 0 && !entry.print_config_id && entry.manual_unit_price === "") return `Pilih posisi cetak katalog untuk item ${index + 1} atau gunakan harga manual.`;
        if (entry.manual_unit_price !== "" && (!Number(entry.manual_unit_price) || !entry.price_override_reason.trim())) {
          return `Harga manual item ${index + 1} harus lebih dari 0 dan memiliki alasan.`;
        }
        if (!itemTotals[index]?.total) return `Harga item ${index + 1} belum tersedia. Pilih harga manual atau konfigurasi katalog yang sesuai.`;
      }
    }
    if (stepIndex === 2 && (!form.order_date || !form.deadline)) return "Tanggal pesanan dan target tanggal selesai wajib diisi.";
    return "";
  };

  const nextStep = () => {
    setError("");
    setStep((current) => Math.min(current + 1, 3));
  };

  const submitOrder = async () => {
    setError("");
    for (let stepIndex = 0; stepIndex < 3; stepIndex += 1) {
      const validation = validateStep(stepIndex);
      if (validation) {
        if (stepIndex === 0) setShowCustomerFields(true);
        setStep(stepIndex);
        setError(validation);
        return;
      }
    }
    setSaving(true);
    const payload = {
      ...form,
      items: form.items.map((entry) => Object.fromEntries(Object.entries(entry).filter(([field]) => field !== "key"))),
    };
    try {
      const created = await orderApi.create(payload);
      onCreated?.(created);
    } catch (err) {
      setError(err.message || "Pesanan gagal disimpan.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <motion.div
      className="create-order-overlay"
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.2 }}
      onMouseDown={(event) => { if (event.target === event.currentTarget && !saving) onClose?.(); }}
    >
      <motion.section
        className="create-order-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="create-order-title"
        initial={{ opacity: 0, y: 18, scale: 0.96 }}
        animate={{ opacity: 1, y: 0, scale: 1 }}
        exit={{ opacity: 0, y: 12, scale: 0.96 }}
        transition={{ type: "spring", stiffness: 360, damping: 28 }}
      >
        <header className="create-order-header">
          <div className="create-order-brand"><span><ClipboardList size={19} aria-hidden="true" /></span><div><h2 id="create-order-title">Formulir Pesanan</h2><p>Buat pesanan baru untuk PT QA'OS Kreasi Indonesia</p></div></div>
          <button type="button" className="create-order-close" onClick={onClose} disabled={saving} aria-label="Tutup"><X size={19} /></button>
        </header>
        <nav className="create-order-steps" aria-label="Langkah formulir">
          {STEPS.map((label, index) => <div key={label} className={`create-step ${index === step ? "active" : ""} ${index < step ? "complete" : ""}`}>
            <span>{index < step ? <Check size={14} /> : index + 1}</span><b>{label}</b>
          </div>)}
        </nav>

        <main className="create-order-content">
          <div className="create-order-step-label">LANGKAH {step + 1} DARI 4</div>
          {step === 0 && <section>
            <h3>Mulai dari percakapan, atau isi sendiri</h3>
            <p className="create-order-help">Isi informasi pelanggan dan percakapan bila tersedia. Data pesanan tetap perlu ditinjau sebelum disimpan.</p>
            <div className="create-order-input-tabs">
              <button type="button" className={inputMode === "whatsapp" ? "selected" : ""} onClick={() => { setInputMode("whatsapp"); setExtractionNotice(""); setExtractionError(false); }}><MessageSquareText size={14} /> Tempel Teks / WhatsApp</button>
              <button type="button" className={inputMode === "manual" ? "selected" : ""} onClick={() => { setInputMode("manual"); setShowCustomerFields(true); setExtractionNotice(""); setExtractionError(false); }}><Pencil size={14} /> Isi Manual</button>
            </div>
            {inputMode === "whatsapp" && <div className="create-order-extract-panel">
              <label className="create-order-field create-order-wide">Teks pesanan pelanggan
                <textarea rows="4" value={form.raw_whatsapp_chat} onChange={(e) => { updateForm("raw_whatsapp_chat", e.target.value); setExtractionNotice(""); setExtractionError(false); }} placeholder="Tempel percakapan WhatsApp pelanggan di sini" />
              </label>
              <div className="create-order-extract-actions"><small>{catalogError ? "Katalog gagal dimuat; muat ulang sebelum ekstraksi." : !catalog ? "Memuat katalog…" : "Teks percakapan dikirim ke AI untuk mengisi data awal pesanan."}</small><button type="button" className="create-order-extract-button" onClick={handleAutoExtract} disabled={extracting || !catalog}>{extracting ? "Mengekstrak…" : "Ekstrak & Isi Form"}</button></div>
              {extractionNotice && <div className={`${extractionError ? "create-order-error" : "create-order-info"} create-order-extract-notice`} role={extractionError ? "alert" : "status"}>{extractionNotice}</div>}
            </div>}
            {showCustomerFields && <div className="create-order-grid">
              <label className="create-order-field">Nama pemesan / PIC <em>*</em><input value={form.customer_name} onChange={(e) => updateForm("customer_name", e.target.value)} placeholder="Nama pemesan" autoFocus /></label>
              <label className="create-order-field">Perusahaan / instansi<input value={form.customer_institution} onChange={(e) => updateForm("customer_institution", e.target.value)} placeholder="Nama perusahaan atau komunitas" /></label>
              <label className="create-order-field">Nomor WhatsApp <em>*</em><input value={form.customer_whatsapp} onChange={(e) => updateForm("customer_whatsapp", e.target.value)} placeholder="Contoh: 081234567890" inputMode="tel" /></label>
              <label className="create-order-field create-order-wide">Alamat pengiriman<textarea rows="2" value={form.shipping_address} onChange={(e) => updateForm("shipping_address", e.target.value)} placeholder="Masukkan alamat lengkap (opsional)" /></label>
            </div>}
          </section>}

          {step === 1 && <section>
            <h3>Rincian produk pesanan</h3><p className="create-order-help">Tambahkan item untuk kombinasi produk, warna, bahan, atau desain yang berbeda.</p>
            {catalogError && <div className="create-order-error">{catalogError}</div>}
            {!catalog && !catalogError && <p className="create-order-loading">Memuat pilihan produk dan harga katalog…</p>}
            {form.items.map((entry, index) => {
              const total = itemTotals[index] || { quantity: 0, tier: "SATUAN", total: 0 };
              const product = catalog?.products?.find((row) => row.id === Number(entry.product_id));
              const isManual = entry.manual_unit_price !== "";
              return <article className="create-order-item" key={entry.key}>
                <div className="create-order-item-heading"><strong>{String(index + 1).padStart(2, "0")} {product?.name || "Produk baru"}</strong>{total.quantity > 0 && <span className={`create-order-price-badge ${isManual ? "manual" : ""}`}>{isManual ? "Harga manual" : `Harga ${total.tier.toLowerCase()}`}</span>}{form.items.length > 1 && <button type="button" onClick={() => setForm((current) => ({ ...current, items: current.items.filter((row) => row.key !== entry.key) }))}><Trash2 size={14} /> Hapus</button>}</div>
                <div className="create-order-grid">
                  <label className="create-order-field">Jenis produk <em>*</em><select value={entry.product_id} onChange={(e) => handleProductChange(index, e.target.value)}><option value="">Pilih jenis produk</option>{catalog?.products?.map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
                  <label className="create-order-field">Bahan / varian <em>*</em><select value={entry.material_id} onChange={(e) => handleMaterialChange(index, e.target.value)} disabled={!entry.product_id}><option value="">Pilih bahan / varian</option>{materialsFor(entry).map((row) => <option key={row.id} value={row.id}>{row.name}</option>)}</select></label>
                  <label className="create-order-field">Warna katalog{colorsFor(entry).length > 0 && <em> *</em>}<select value={entry.color_id} onChange={(e) => updateItem(index, "color_id", e.target.value)} disabled={!entry.product_id}><option value="">{colorsFor(entry).length ? "Pilih warna" : "Tidak tersedia untuk produk ini"}</option>{colorsFor(entry).map((row) => <option key={row.id} value={row.id}>{row.catalog_number ? `${String(row.catalog_number).padStart(2, "0")} · ` : ""}{row.name}</option>)}</select></label>
                  <label className="create-order-field">Tipe lengan / potongan<select value={entry.sleeve_type_id} onChange={(e) => { updateItem(index, "sleeve_type_id", e.target.value); updateItem(index, "quantities", {}); }} disabled={!entry.material_id}><option value="">Pilih tipe lengan / potongan</option>{variantsFor(entry).map((row) => <option key={row.id} value={row.id} disabled={row.unavailable}>{row.unavailable ? `${row.name} (rentang ukuran belum tersedia)` : row.name}</option>)}</select></label>
                  <label className="create-order-field">Metode cetak / bordir{methodsFor(entry).length > 0 && <em>*</em>}<select value={entry.custom_method} onChange={(e) => { updateItem(index, "custom_method", e.target.value); updateItem(index, "print_config_id", ""); updateItem(index, "print_position", ""); }} disabled={!entry.product_id}><option value="">Pilih metode cetak / bordir</option>{methodsFor(entry).map((method) => <option key={method} value={method}>{method}</option>)}</select></label>
                  <label className="create-order-field">Posisi cetak / bordir{printConfigsFor(entry).length > 0 && <em>*</em>}<select value={entry.print_config_id} onChange={(e) => handlePrintConfigChange(index, e.target.value)} disabled={!entry.product_id || !entry.custom_method}><option value="">Pilih kode dan detail posisi</option>{printConfigsFor(entry).map((row) => <option key={row.id} value={row.id}>{row.code} · {row.print_details}</option>)}</select></label>
                </div>
                <div className="create-order-size-area"><div><strong>Kuantitas per ukuran <em>*</em></strong><small>Harga satuan mengikuti harga jual katalog berdasarkan jumlah pesanan.</small></div>
                  {sizesFor(entry).length ? <div className="create-order-size-grid">{sizesFor(entry).map((size) => <label key={size.size_id}>{size.size_code}<input type="number" min="0" step="1" value={entry.quantities[size.size_code] || ""} onChange={(e) => updateItem(index, "quantities", { ...entry.quantities, [size.size_code]: e.target.value })} placeholder="0" /></label>)}</div> : <div className="create-order-empty-sizes">Pilih produk, bahan, dan tipe potongan yang memiliki rentang ukuran di katalog.</div>}
                  <div className="create-order-item-total"><span>{total.quantity} pcs · {total.tier === "GROSIR" ? "Harga grosir" : "Harga satuan"}</span><strong>Total item&nbsp; Rp {money(total.total)}</strong></div>
                </div>
                <details className="create-order-advanced"><summary>Penyesuaian harga dan detail produksi</summary>
                  <div className="create-order-grid">
                    <label className="create-order-field">Harga jual manual per pcs<input type="number" min="0" value={entry.manual_unit_price} onChange={(e) => updateItem(index, "manual_unit_price", e.target.value)} placeholder="Kosongkan untuk harga katalog" /></label>
                    {isManual && <label className="create-order-field">Alasan perubahan harga <em>*</em><input value={entry.price_override_reason} onChange={(e) => updateItem(index, "price_override_reason", e.target.value)} placeholder="Jelaskan alasan harga khusus" /></label>}
                    <label className="create-order-field">Ukuran desain<input value={entry.design_size} onChange={(e) => updateItem(index, "design_size", e.target.value)} placeholder="Contoh: A4 atau 10 × 10 cm" /></label>
                    <label className="create-order-field">Tautan mockup desain<input type="url" value={entry.design_link} onChange={(e) => updateItem(index, "design_link", e.target.value)} placeholder="https://" /></label>
                    <label className="create-order-field create-order-wide">Catatan cetak / produksi<textarea rows="2" value={entry.custom_print_notes} onChange={(e) => updateItem(index, "custom_print_notes", e.target.value)} placeholder="Instruksi khusus untuk tim produksi" /></label>
                  </div>
                </details>
              </article>;
            })}
            <button type="button" className="create-order-add-item" onClick={() => setForm((current) => ({ ...current, items: [...current.items, newItem()] }))}><Plus size={15} /> Tambah Produk</button>
          </section>}

          {step === 2 && <section>
            <h3>Atur jadwal & kebutuhan produksi</h3><p className="create-order-help">Tentukan tanggal sesuai kesepakatan dengan pelanggan.</p>
            <div className="create-order-info">Estimasi AI belum tersedia untuk formulir manual. Sistem tidak mengisi estimasi tanpa hasil prediksi.</div>
            <div className="create-order-grid">
              <label className="create-order-field">Tanggal pesanan <em>*</em><input type="date" value={form.order_date} onChange={(e) => updateForm("order_date", e.target.value)} /></label>
              <label className="create-order-field">Target tanggal selesai <em>*</em><input type="date" min={form.order_date} value={form.deadline} onChange={(e) => updateForm("deadline", e.target.value)} /></label>
              <label className="create-order-field">Batas pelunasan (opsional)<input type="date" min={form.order_date} value={form.final_payment_due_date} onChange={(e) => updateForm("final_payment_due_date", e.target.value)} /></label>
              <label className="create-order-field">Prioritas<select value={form.priority} onChange={(e) => updateForm("priority", e.target.value)}><option value="normal">Normal</option><option value="mendesak">Mendesak</option></select></label>
              <label className="create-order-field">Ketersediaan stok<select value={form.stock_status} onChange={(e) => updateForm("stock_status", e.target.value)}><option value="ready">Ready</option><option value="kosong">Kosong</option></select></label>
              <label className="create-order-field">Informasi pengiriman<input value={form.shipping_info} onChange={(e) => updateForm("shipping_info", e.target.value)} placeholder="Kurir atau catatan pengiriman (opsional)" /></label>
              <label className="create-order-field create-order-wide">Catatan umum pesanan<textarea rows="3" value={form.notes} onChange={(e) => updateForm("notes", e.target.value)} placeholder="Catatan untuk pesanan atau tim produksi" /></label>
            </div>
          </section>}

          {step === 3 && <section>
            <h3>Tinjau biaya & simpan pesanan</h3><p className="create-order-help">Pastikan data pelanggan, rincian produk, dan jadwal sudah sesuai.</p>
            <div className="create-order-review-grid"><div className="create-order-grid">
              <label className="create-order-field">Diskon (Rp)<input type="number" min="0" value={form.discount_amount} onChange={(e) => updateForm("discount_amount", e.target.value)} /></label>
              <label className="create-order-field">Ongkos kirim / biaya tambahan (Rp)<input type="number" min="0" value={form.additional_cost} onChange={(e) => updateForm("additional_cost", e.target.value)} /></label>
              <label className="create-order-field">Target DP (Rp)<input type="number" min="0" max={totalAmount} value={form.dp_target_amount === "" ? suggestedDp : form.dp_target_amount} onChange={(e) => updateForm("dp_target_amount", e.target.value)} /><small>Saran awal 50% dari total tagihan.</small></label>
              <div className="create-order-dp-note">Target DP adalah jumlah yang disepakati. Pembayaran dan verifikasinya dicatat terpisah.</div>
            </div><aside className="create-order-bill"><h4>Ringkasan Tagihan</h4><div><span>Subtotal ({itemTotals.reduce((sum, row) => sum + row.quantity, 0)} pcs)</span><b>Rp {money(subtotal)}</b></div><div><span>Diskon</span><b>− Rp {money(discount)}</b></div><div><span>Biaya tambahan</span><b>Rp {money(additionalCost)}</b></div><hr /><strong>TOTAL TAGIHAN</strong><output>Rp {money(totalAmount)}</output><p>Target DP&nbsp; Rp {money(form.dp_target_amount === "" ? suggestedDp : Number(form.dp_target_amount))}</p></aside></div>
            <div className="create-order-customer-summary"><strong>{form.customer_name} {form.customer_institution && `· ${form.customer_institution}`}</strong><span>{form.customer_whatsapp} · {form.shipping_address || "Alamat belum diisi"}</span><span>{form.items.length} item produk · target selesai {form.deadline}</span></div>
          </section>}
          {error && <div className="create-order-error" role="alert">{error}</div>}
        </main>

        <footer className="create-order-footer"><span>{step === 3 ? "Data dapat ditinjau kembali sebelum disimpan." : "Simpan setelah data pelanggan dan produk lengkap."}</span><div>{step > 0 && <button type="button" className="create-order-secondary" onClick={() => { setError(""); setStep((current) => current - 1); }}><ChevronLeft size={15} /> Kembali</button>}{step < 3 ? <button type="button" className="create-order-primary" onClick={nextStep}>Lanjut: {STEPS[step + 1]} <ChevronRight size={15} /></button> : <button type="button" className="create-order-primary" onClick={submitOrder} disabled={saving}>{saving ? "Menyimpan…" : "Simpan Pesanan"}</button>}</div></footer>
      </motion.section>
    </motion.div>
  );
}

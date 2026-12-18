import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Box,
  Palette,
  SlidersHorizontal,
  Plus,
  Search,
  ArrowRight,
  Shirt,
  HardHat,
  ShoppingBag,
  Layers,
  X,
  Check,
  Tag,
  Sparkles,
  AlertCircle,
  RefreshCw,
  Trash2,
  AlertTriangle,
} from "lucide-react";
import { AnimatePresence, motion } from "framer-motion";
import PageTransition from "../../../components/common/PageTransition";
import { item } from "../../../components/common/pageTransitionVariants";
import { catalogApi } from "../../../services/catalogService";
import ActionFeedbackModal from "../../../components/common/ActionFeedbackModal";
import "../../../styles/css/catalog.css";

const formatCurrency = (val) =>
  new Intl.NumberFormat("id-ID").format(Math.round(Number(val) || 0));

const normalizeCatalog = (data = {}) => ({
  products: data.products || [],
  materials: data.materials || [],
  colors: data.colors || [],
  printConfigs: data.printConfigs || [],
  sizes: data.sizes || [],
  sleeveTypes: data.sleeveTypes || [],
  availableSizes: data.availableSizes || [],
  priceRules: data.priceRules || [],
});

const SLEEVE_OPTIONS = [
  "Short Sleeve",
  "Long Sleeve",
  "Short Sleeve Anak",
  "Long Sleeve Anak",
  "Short Sleeve Oversize",
  "Short Sleeve Slimfit",
  "Rib Long Sleeve",
  "Raglan Short Sleeve",
  "Raglan Long Sleeve",
  "Raglan 3/4",
];

function getProductVisualTheme(code = "", name = "") {
  const key = `${code} ${name}`.toLowerCase();
  if (key.includes("polo")) {
    return {
      bg: "#ecfdf5",
      color: "#10b981",
      badge: "POLO",
      category: "kaos_polo",
      Icon: Shirt,
    };
  }
  if (key.includes("jersey")) {
    return {
      bg: "#f0f9ff",
      color: "#0284c7",
      badge: "JERSEY",
      category: "jersey",
      Icon: Shirt,
    };
  }
  if (key.includes("topi")) {
    return {
      bg: "#fefce8",
      color: "#eab308",
      badge: "TOPI",
      category: "aksesoris",
      Icon: HardHat,
    };
  }
  if (key.includes("tote")) {
    return {
      bg: "#fff7ed",
      color: "#f97316",
      badge: "TOTE",
      category: "aksesoris",
      Icon: ShoppingBag,
    };
  }
  return {
    bg: "#eff6ff",
    color: "#3b82f6",
    badge: code || "KAOS",
    category: "kaos_polo",
    Icon: Box,
  };
}

export default function CatalogPage() {
  const [catalog, setCatalog] = useState({
    products: [],
    materials: [],
    colors: [],
    printConfigs: [],
    sizes: [],
    sleeveTypes: [],
    availableSizes: [],
    priceRules: [],
  });
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // Filter & Sorting
  const [searchQuery, setSearchQuery] = useState("");
  const [activeCategory, setActiveCategory] = useState("all");
  const [sortBy, setSortBy] = useState("popular");

  // Modal States
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [managedProduct, setManagedProduct] = useState(null);
  const [isColorModalOpen, setIsColorModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState(null);

  // Modal Konfirmasi Hapus Kustom (Produk / Warna)
  const [deleteTarget, setDeleteTarget] = useState(null);

  // Form Modal Tambah Produk
  const [newProductType, setNewProductType] = useState("");
  const [newMaterialsList, setNewMaterialsList] = useState([]);
  const [newMaterialName, setNewMaterialName] = useState("");
  const [isCustomProductType, setIsCustomProductType] = useState(false);
  const [isCustomMaterialName, setIsCustomMaterialName] = useState(false);
  const [newSleeveTypes, setNewSleeveTypes] = useState([]);
  const [newDescription, setNewDescription] = useState("");
  const [newStartingPrice, setNewStartingPrice] = useState("");
  const [newLeadDays, setNewLeadDays] = useState("7");
  const [newGrosirQty, setNewGrosirQty] = useState("12");
  const [newDefaultMethod, setNewDefaultMethod] = useState("Sablon DTF");

  // Form Modal Kelola Produk
  const [editName, setEditName] = useState("");
  const [editDescription, setEditDescription] = useState("");
  const [editPrice, setEditPrice] = useState("");
  const [editLeadDays, setEditLeadDays] = useState("7");
  const [editIsActive, setEditIsActive] = useState(true);
  const [editMaterials, setEditMaterials] = useState([]);
  const [editSizeRows, setEditSizeRows] = useState([]);
  const [setupMaterial, setSetupMaterial] = useState("");
  const [setupSleeveType, setSetupSleeveType] = useState("");
  const [editSleeveTypes, setEditSleeveTypes] = useState([]);
  const [materialInputToAdd, setMaterialInputToAdd] = useState("");
  const [isCustomManageMaterial, setIsCustomManageMaterial] = useState(false);

  // Tambah Print Config di dalam Kelola Produk
  const [newCfgCode, setNewCfgCode] = useState("");
  const [newCfgMethod, setNewCfgMethod] = useState("Sablon DTF");
  const [newCfgDetails, setNewCfgDetails] = useState("");

  // Form Modal Kelola Warna
  const [colorNameInput, setColorNameInput] = useState("");
  const [colorHexInput, setColorHexInput] = useState("#1B2A4A");
  const [colorNumberInput, setColorNumberInput] = useState("");

  const fetchCatalog = useCallback(async () => {
    try {
      const data = await catalogApi.getAll();
      setError("");
      setCatalog(normalizeCatalog(data));
    } catch (err) {
      setError(err.message || "Gagal memuat master katalog produk.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    const timeoutId = setTimeout(fetchCatalog, 0);
    return () => clearTimeout(timeoutId);
  }, [fetchCatalog]);

  // Statistik Header
  const stats = useMemo(() => {
    const activeProducts = catalog.products.filter((p) => p.is_active).length;
    const activeColors = catalog.colors.filter(
      (c) => c.is_active && c.name.toLowerCase() !== "lainnya"
    ).length;
    const uniqueConfigCodes = new Set(
      catalog.printConfigs.map((c) => c.code)
    ).size;

    return {
      activeProducts,
      activeColors,
      uniqueConfigCodes,
    };
  }, [catalog]);

  // Hitungan jumlah tiap tab kategori
  const categoryCounts = useMemo(() => {
    let kaosPolo = 0;
    let jersey = 0;
    let aksesoris = 0;

    for (const p of catalog.products) {
      const theme = getProductVisualTheme(p.code, p.name);
      if (theme.category === "kaos_polo") kaosPolo++;
      else if (theme.category === "jersey") jersey++;
      else aksesoris++;
    }

    return {
      all: catalog.products.length,
      kaos_polo: kaosPolo,
      jersey,
      aksesoris,
    };
  }, [catalog.products]);

  // Filter & Sort Daftar Produk
  const filteredProducts = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();

    const list = catalog.products.filter((prod) => {
      const theme = getProductVisualTheme(prod.code, prod.name);
      if (activeCategory !== "all" && theme.category !== activeCategory) {
        return false;
      }

      if (!q) return true;

      const matText = (prod.materials || [])
        .map((m) => m.name)
        .join(" ")
        .toLowerCase();
      const methodText = (prod.methods || []).join(" ").toLowerCase();

      return (
        prod.name.toLowerCase().includes(q) ||
        prod.code.toLowerCase().includes(q) ||
        matText.includes(q) ||
        methodText.includes(q)
      );
    });

    return [...list].sort((a, b) => {
      if (sortBy === "price_asc") {
        return (a.starting_price ?? 99999999) - (b.starting_price ?? 99999999);
      }
      if (sortBy === "price_desc") {
        return (b.starting_price ?? 0) - (a.starting_price ?? 0);
      }
      if (sortBy === "name_asc") {
        return a.name.localeCompare(b.name);
      }
      return a.id - b.id;
    });
  }, [catalog.products, searchQuery, activeCategory, sortBy]);

  // Filter baris ukuran & harga berdasarkan dropdown material dan tipe lengan
  const visibleSizeRows = useMemo(() => {
    return editSizeRows.filter((row) => {
      const matchMaterial =
        !setupMaterial ||
        row.materialName.toLowerCase() === setupMaterial.toLowerCase();

      const matchSleeve = !setupSleeveType
        ? !row.sleeveTypeId ||
          ["none", "na"].includes(
            (
              catalog.sleeveTypes.find(
                (s) => String(s.id) === String(row.sleeveTypeId)
              )?.name || ""
            ).toLowerCase()
          )
        : String(row.sleeveTypeId || "") === String(setupSleeveType);

      return matchMaterial && matchSleeve;
    });
  }, [editSizeRows, setupMaterial, setupSleeveType, catalog.sleeveTypes]);

  // Warna preview di bagian bawah halaman
  const previewColors = useMemo(() => {
    return catalog.colors
      .filter((c) => c.name.toLowerCase() !== "lainnya" && c.hex_code)
      .slice(0, 8);
  }, [catalog.colors]);

  const openAddModal = () => {
    setNewProductType("");
    setNewMaterialsList([]);
    setNewMaterialName("");
    setIsCustomProductType(false);
    setIsCustomMaterialName(false);
    setNewSleeveTypes([]);
    setNewDescription("");
    setNewStartingPrice("");
    setNewLeadDays("7");
    setNewGrosirQty("12");
    setNewDefaultMethod("Sablon DTF");
    setIsAddModalOpen(true);
  };

  const handleAddNewMaterialChip = () => {
    const clean = newMaterialName.trim();
    if (!clean) return;
    if (!newMaterialsList.some((m) => m.toLowerCase() === clean.toLowerCase())) {
      setNewMaterialsList((prev) => [...prev, clean]);
    }
    setNewMaterialName("");
    setIsCustomMaterialName(false);
  };

  const handleRemoveNewMaterialChip = (matName) => {
    setNewMaterialsList((prev) => prev.filter((m) => m !== matName));
  };

  const toggleNewSleeve = (sleeve) => {
    setNewSleeveTypes((prev) =>
      prev.includes(sleeve) ? prev.filter((s) => s !== sleeve) : [...prev, sleeve]
    );
  };

  const handleCreateProductSubmit = async (e) => {
    e.preventDefault();
    const pendingMat = newMaterialName.trim();
    const combinedMaterials = [...newMaterialsList];
    if (
      pendingMat &&
      !combinedMaterials.some((m) => m.toLowerCase() === pendingMat.toLowerCase())
    ) {
      combinedMaterials.push(pendingMat);
    }

    if (combinedMaterials.length === 0) {
      setFeedback({
        type: "error",
        title: "Material Belum Dipilih",
        message: "Pilih atau tambahkan minimal 1 material / bahan untuk produk ini.",
      });
      return;
    }

    try {
      setSaving(true);
      const updated = await catalogApi.createProduct({
        productType: newProductType.trim(),
        materials: combinedMaterials,
        materialName: combinedMaterials[0],
        sleeveTypes: newSleeveTypes,
        description: newDescription,
        startingPrice: newStartingPrice,
        estimatedLeadDays: newLeadDays,
        grosirMinQty: newGrosirQty,
        defaultMethod: newDefaultMethod,
      });

      setCatalog(normalizeCatalog(updated));
      setIsAddModalOpen(false);
      setFeedback({
        type: "success",
        title: "Katalog Produk Diperbarui",
        message: `Jenis produk "${newProductType.trim()}" dengan ${
          combinedMaterials.length
        } material (${combinedMaterials.join(
          ", "
        )}) berhasil disimpan ke database dan siap dipilih pada formulir pesanan.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        title: "Gagal Menambah Produk",
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const openManageProduct = (prod) => {
    setManagedProduct(prod);
    setEditName(prod.name || "");
    setEditDescription(prod.description || "");
    setEditPrice(
      prod.starting_price !== null && prod.starting_price !== undefined
        ? String(prod.starting_price)
        : ""
    );
    setEditLeadDays(String(prod.estimated_lead_days || 7));
    setEditIsActive(Boolean(prod.is_active));
    setEditMaterials((prod.materials || []).map((m) => m.name));
    const available = catalog.availableSizes.filter((row) => row.product_id === prod.id);
    const rowMap = new Map();
    const printConfigs = (prod.printConfigs || []).filter((config) => config.is_active !== false);
    for (const sizeRow of available) {
      const material = catalog.materials.find((item) => item.id === sizeRow.material_id);
      for (const config of printConfigs) {
        const matches = (rule) => rule.product_id === prod.id
          && rule.material_id === sizeRow.material_id
          && String(rule.sleeve_type_id || "none") === String(sizeRow.sleeve_type_id || "none")
          && rule.size_id === sizeRow.size_id
          && rule.print_config_id === config.print_config_id;
        const unit = catalog.priceRules.find((rule) => matches(rule) && rule.price_tier === "SATUAN");
        const wholesale = catalog.priceRules.find((rule) => matches(rule) && rule.price_tier === "GROSIR");
        const key = `${sizeRow.material_id}:${sizeRow.sleeve_type_id || "none"}:${sizeRow.size_id}:${config.print_config_id}`;
        rowMap.set(key, {
          materialName: material?.name || "",
          sleeveTypeId: sizeRow.sleeve_type_id == null ? "" : String(sizeRow.sleeve_type_id),
          sizeId: String(sizeRow.size_id),
          printConfigId: String(config.print_config_id),
          unitPrice: unit ? String(unit.selling_price) : "",
          wholesalePrice: wholesale ? String(wholesale.selling_price) : "",
          isNew: false,
        });
      }
    }
    setEditSizeRows(Array.from(rowMap.values()));
    setSetupMaterial((prod.materials || [])[0]?.name || "");
    const firstSleeve = (prod.sleeveTypes || []).find((name) => name && name !== "None" && name !== "NA");
    const firstSleeveId = catalog.sleeveTypes.find((sleeve) => sleeve.name === firstSleeve)?.id;
    setSetupSleeveType(firstSleeveId ? String(firstSleeveId) : "");
    setEditSleeveTypes(
      (prod.sleeveTypes || []).filter((s) => s && s !== "None" && s !== "NA")
    );
    setMaterialInputToAdd("");
    setIsCustomManageMaterial(false);
    setNewCfgCode("");
    setNewCfgMethod("Sablon DTF");
    setNewCfgDetails("");
  };

  const handleAddSizeVariant = (materialName, sleeveTypeId) => {
    if (!materialName) return;
    const configs = (managedProduct?.printConfigs || []).filter((config) => config.is_active !== false);
    const existingKeys = new Set(editSizeRows.map((row) => `${row.materialName.toLowerCase()}:${row.sleeveTypeId || "none"}:${row.sizeId}:${row.printConfigId}`));
    const regularSizes = catalog.sizes.filter((size) => size.code !== "All Size");
    const candidateSizes = sleeveTypeId || editSleeveTypes.length === 0
      ? (regularSizes.length > 0 ? regularSizes : catalog.sizes)
      : catalog.sizes.filter((size) => size.code === "All Size");
    const additions = configs.flatMap((config) => candidateSizes
      .filter((size) => !existingKeys.has(`${materialName.toLowerCase()}:${sleeveTypeId || "none"}:${size.id}:${config.print_config_id}`))
      .map((size) => ({ materialName, sleeveTypeId, sizeId: String(size.id), printConfigId: String(config.print_config_id), unitPrice: "", wholesalePrice: "", isNew: true })));
    setEditSizeRows((rows) => [...rows, ...additions]);
  };

  const toggleEditSleeve = (sleeveName) => {
    const active = editSleeveTypes.includes(sleeveName);
    const sleeveId = catalog.sleeveTypes.find((row) => row.name === sleeveName)?.id;
    const configs = (managedProduct?.printConfigs || []).filter((config) => config.is_active !== false);
    if (!active && (!sleeveId || !editMaterials.length || !configs.length)) {
      setFeedback({
        type: "error",
        title: "Konfigurasi Belum Siap",
        message: "Tambahkan material dan konfigurasi cetak sebelum menambahkan tipe lengan.",
      });
      return;
    }

    if (active) {
      const remainingSleeves = editSleeveTypes.filter((name) => name !== sleeveName);
      const removedSleeveId = String(sleeveId);
      setEditSleeveTypes(remainingSleeves);
      if (String(setupSleeveType) === removedSleeveId) {
        const nextSleeveId = catalog.sleeveTypes.find((row) => remainingSleeves.includes(row.name))?.id;
        setSetupSleeveType(nextSleeveId ? String(nextSleeveId) : "");
      }
      setEditSizeRows((rows) => {
        const kept = rows.filter((row) => String(row.sleeveTypeId || "") !== removedSleeveId);
        if (remainingSleeves.length > 0) return kept;
        const allSize = catalog.sizes.find((size) => size.code === "All Size");
        if (!allSize) return kept;
        const existingKeys = new Set(kept.map((row) => `${row.materialName.toLowerCase()}:${row.sleeveTypeId || "none"}:${row.sizeId}:${row.printConfigId}`));
        const noSleeveRows = configs.flatMap((config) => editMaterials
          .filter((materialName) => !existingKeys.has(`${materialName.toLowerCase()}:none:${allSize.id}:${config.print_config_id}`))
          .map((materialName) => ({
            materialName,
            sleeveTypeId: "",
            sizeId: String(allSize.id),
            printConfigId: String(config.print_config_id),
            unitPrice: "",
            wholesalePrice: "",
            isNew: true,
          })));
        return [...kept, ...noSleeveRows];
      });
      return;
    }

    const nextSleeves = [...editSleeveTypes, sleeveName];
    setEditSleeveTypes(nextSleeves);
    setEditSizeRows((rows) => {
      const noneIds = new Set(catalog.sleeveTypes.filter((row) => row.name === "None" || row.name === "NA").map((row) => String(row.id)));
      const kept = rows.filter((row) => row.sleeveTypeId && !noneIds.has(String(row.sleeveTypeId)));
      const existingKeys = new Set(kept.map((row) => `${row.materialName.toLowerCase()}:${row.sleeveTypeId || "none"}:${row.sizeId}:${row.printConfigId}`));
      const additions = configs.flatMap((config) => editMaterials.flatMap((materialName) => catalog.sizes
        .filter((size) => size.code !== "All Size" && !existingKeys.has(`${materialName.toLowerCase()}:${sleeveId}:${size.id}:${config.print_config_id}`))
        .map((size) => ({
          materialName,
          sleeveTypeId: String(sleeveId),
          sizeId: String(size.id),
          printConfigId: String(config.print_config_id),
          unitPrice: "",
          wholesalePrice: "",
          isNew: true,
        }))));
      return [...kept, ...additions];
    });
    if (!setupSleeveType) setSetupSleeveType(String(sleeveId));
  };

  const handleAddMaterialChip = () => {
    const clean = materialInputToAdd.trim();
    if (!clean) return;
    if (!editMaterials.some((m) => m.toLowerCase() === clean.toLowerCase())) {
      setEditMaterials((prev) => [...prev, clean]);
    }
    setMaterialInputToAdd("");
    setIsCustomManageMaterial(false);
  };

  const handleRemoveMaterialChip = (matName) => {
    setEditMaterials((prev) => prev.filter((m) => m !== matName));
    setEditSizeRows((prev) => prev.filter((row) => row.materialName.toLowerCase() !== matName.toLowerCase()));
    if (setupMaterial.toLowerCase() === matName.toLowerCase()) setSetupMaterial("");
  };

  const handleSaveManagedProduct = async (e) => {
    e.preventDefault();
    if (!managedProduct) return;
    if (editSizeRows.some((row) => row.isNew && (row.unitPrice === "" || row.wholesalePrice === ""))) {
      setFeedback({
        type: "error",
        title: "Harga Ukuran Belum Lengkap",
        message: "Lengkapi harga satuan dan grosir untuk ukuran baru, atau hapus ukuran yang belum digunakan.",
      });
      return;
    }
    if (editSizeRows.some((row) => (row.unitPrice === "") !== (row.wholesalePrice === ""))) {
      setFeedback({
        type: "error",
        title: "Harga Belum Lengkap",
        message: "Isi harga satuan dan grosir untuk setiap ukuran, atau hapus baris ukuran yang belum dipakai.",
      });
      return;
    }

    try {
      setSaving(true);
      const updated = await catalogApi.updateProduct(managedProduct.id, {
        name: editName,
        description: editDescription,
        startingPrice: editPrice,
        estimatedLeadDays: editLeadDays,
        isActive: editIsActive,
        materials: editMaterials,
        availableSizes: managedProduct.printConfigs?.length
          ? editSizeRows
              .filter((row) => row.unitPrice !== "" && row.wholesalePrice !== "")
              .map((row) => ({
                materialName: row.materialName,
                sleeveTypeId: row.sleeveTypeId ? Number(row.sleeveTypeId) : null,
                sizeId: Number(row.sizeId),
              }))
          : (catalog.availableSizes || [])
              .filter((row) => String(row.product_id) === String(managedProduct.id))
              .map((row) => ({
                materialName: catalog.materials.find((material) => String(material.id) === String(row.material_id))?.name || "",
                sleeveTypeId: row.sleeve_type_id == null ? null : Number(row.sleeve_type_id),
                sizeId: Number(row.size_id),
              }))
              .filter((row) => editMaterials.some((material) => material.toLowerCase() === row.materialName.toLowerCase())),
        priceRules: editSizeRows.filter((row) => row.unitPrice !== "" && row.wholesalePrice !== "").map((row) => ({
          materialName: row.materialName,
          sleeveTypeId: row.sleeveTypeId ? Number(row.sleeveTypeId) : null,
          sizeId: Number(row.sizeId),
          printConfigId: row.printConfigId ? Number(row.printConfigId) : null,
          unitPrice: Number(row.unitPrice),
          wholesalePrice: Number(row.wholesalePrice),
        })),
      });

      setCatalog(normalizeCatalog(updated));
      setManagedProduct(null);
      setFeedback({
        type: "success",
        title: "Perubahan Produk Tersimpan",
        message: `Detail dan daftar material untuk "${editName}" berhasil diperbarui di database PostgreSQL.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        title: "Gagal Menyimpan Produk",
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleConfirmDelete = async () => {
    if (!deleteTarget) return;
    const { type, item: targetItem } = deleteTarget;

    try {
      setSaving(true);
      if (type === "product") {
        const updated = await catalogApi.deleteProduct(targetItem.id);
        setCatalog(normalizeCatalog(updated));
        setManagedProduct(null);
        setDeleteTarget(null);
        setFeedback({
          type: "success",
          title: "Produk Berhasil Dihapus",
          message: `Jenis produk "${targetItem.name}" telah dihapus permanen dari katalog.`,
        });
      } else if (type === "color") {
        const updated = await catalogApi.deleteColor(targetItem.id);
        setCatalog(normalizeCatalog(updated));
        setDeleteTarget(null);
        setFeedback({
          type: "success",
          title: "Warna Berhasil Dihapus",
          message: `Referensi warna "${targetItem.name}" telah dihapus permanen dari katalog.`,
        });
      } else if (type === "printConfig") {
        const updated = await catalogApi.deletePrintConfig(
          deleteTarget.productId,
          targetItem.print_config_id
        );
        setCatalog(normalizeCatalog(updated));
        const refreshedProduct = (updated.products || []).find(
          (product) => String(product.id) === String(deleteTarget.productId)
        );
        if (refreshedProduct) setManagedProduct(refreshedProduct);
        setEditSizeRows((rows) => rows.filter(
          (row) => String(row.printConfigId) !== String(targetItem.print_config_id)
        ));
        setDeleteTarget(null);
        setFeedback({
          type: "success",
          title: "Konfigurasi Dihapus",
          message: `Konfigurasi ${targetItem.custom_method} ${targetItem.code} dihapus dari produk. Harga terkait ikut dihapus dari katalog; riwayat pesanan lama tetap tersimpan.`,
        });
      }
    } catch (err) {
      setDeleteTarget(null);
      setFeedback({
        type: "error",
        title: type === "product"
          ? "Gagal Menghapus Produk"
          : type === "color" ? "Gagal Menghapus Warna" : "Gagal Menghapus Konfigurasi",
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddPrintConfig = async () => {
    if (!managedProduct || !newCfgCode.trim() || !newCfgDetails.trim()) return;
    try {
      setSaving(true);
      const updated = await catalogApi.addPrintConfig(managedProduct.id, {
        code: newCfgCode,
        customMethod: newCfgMethod,
        printDetails: newCfgDetails,
      });

      setCatalog(normalizeCatalog(updated));

      const refreshedProd = (updated.products || []).find(
        (p) => p.id === managedProduct.id
      );
      if (refreshedProd) {
        const addedConfig = refreshedProd.printConfigs.find(
          (config) => config.code === newCfgCode.trim() && config.custom_method === newCfgMethod
        );
        if (addedConfig) {
          const variants = new Map();
          const currentSizeRows = editSizeRows.length > 0
            ? editSizeRows
            : (catalog.availableSizes || [])
                .filter((row) => String(row.product_id) === String(managedProduct.id))
                .map((row) => ({
                  materialName: catalog.materials.find((material) => String(material.id) === String(row.material_id))?.name || "",
                  sleeveTypeId: row.sleeve_type_id == null ? "" : String(row.sleeve_type_id),
                  sizeId: String(row.size_id),
                }))
                .filter((row) => editMaterials.some((material) => material.toLowerCase() === row.materialName.toLowerCase()));
          for (const row of currentSizeRows) {
            const key = `${row.materialName.toLowerCase()}:${row.sleeveTypeId || "none"}:${row.sizeId}`;
            if (!variants.has(key)) variants.set(key, row);
          }
          setEditSizeRows((rows) => [
            ...rows,
            ...Array.from(variants.values()).map((row) => ({
              materialName: row.materialName,
              sleeveTypeId: row.sleeveTypeId,
              sizeId: row.sizeId,
              printConfigId: String(addedConfig.print_config_id),
              unitPrice: "",
              wholesalePrice: "",
            })),
          ]);
        }
        setManagedProduct(refreshedProd);
      }

      setNewCfgCode("");
      setNewCfgDetails("");
    } catch (err) {
      setFeedback({
        type: "error",
        title: "Gagal Menambah Posisi Cetak",
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleAddColorSubmit = async (e) => {
    e.preventDefault();
    if (!colorNameInput.trim()) return;
    try {
      setSaving(true);
      const updated = await catalogApi.saveColor({
        name: colorNameInput,
        hexCode: colorHexInput,
        catalogNumber: colorNumberInput,
        isActive: true,
      });

      setCatalog(normalizeCatalog(updated));
      setColorNameInput("");
      setColorNumberInput("");
      setFeedback({
        type: "success",
        title: "Warna Ditambahkan",
        message: `Warna "${colorNameInput.trim()}" berhasil disimpan ke referensi katalog.`,
      });
    } catch (err) {
      setFeedback({
        type: "error",
        title: "Gagal Menyimpan Warna",
        message: err.message,
      });
    } finally {
      setSaving(false);
    }
  };

  const handleToggleColorActive = async (colorItem) => {
    try {
      const updated = await catalogApi.saveColor({
        id: colorItem.id,
        name: colorItem.name,
        hexCode: colorItem.hex_code,
        catalogNumber: colorItem.catalog_number,
        isActive: !colorItem.is_active,
      });
      setCatalog(normalizeCatalog(updated));
    } catch (err) {
      setFeedback({
        type: "error",
        title: "Gagal Mengubah Status Warna",
        message: err.message,
      });
    }
  };

  const hasCustomProductOption =
    newProductType.trim() !== "" &&
    !catalog.products.some(
      (p) => p.name.toLowerCase() === newProductType.trim().toLowerCase()
    );

  const hasCustomMaterialOption =
    newMaterialName.trim() !== "" &&
    !catalog.materials.some(
      (m) => m.name.toLowerCase() === newMaterialName.trim().toLowerCase()
    );

  return (
    <PageTransition className="catalog-page">
      {/* HEADER */}
      <motion.div variants={item} className="catalog-header">
        <div>
          <span className="catalog-eyebrow">MASTER CATALOG</span>
          <h1>Katalog Produk</h1>
          <p>
            Kelola referensi jenis produk, material bahan, dan konfigurasi harga
            yang digunakan saat membuat maupun mengedit pesanan.
          </p>
        </div>

        <button
          type="button"
          className="btn-catalog-primary"
          onClick={openAddModal}
        >
          <Plus size={16} />
          <span>Tambah Produk</span>
        </button>
      </motion.div>

      {/* KPI SUMMARY CARDS */}
      <motion.div variants={item} className="catalog-stats-grid">
        <div className="catalog-stat-card">
          <div className="catalog-stat-icon blue">
            <Box size={18} />
          </div>
          <div>
            <div className="catalog-stat-value">
              <strong>{stats.activeProducts}</strong>
              <span>Produk</span>
            </div>
            <p>Jenis produk aktif di database</p>
          </div>
        </div>

        <div className="catalog-stat-card">
          <div className="catalog-stat-icon cyan">
            <Palette size={18} />
          </div>
          <div>
            <div className="catalog-stat-value">
              <strong>{stats.activeColors}</strong>
              <span>Warna</span>
            </div>
            <p>Referensi warna resmi katalog</p>
          </div>
        </div>

        <div className="catalog-stat-card">
          <div className="catalog-stat-icon indigo">
            <SlidersHorizontal size={18} />
          </div>
          <div>
            <div className="catalog-stat-value">
              <strong>{stats.uniqueConfigCodes}</strong>
              <span>Konfigurasi</span>
            </div>
            <p>Area sablon dan bordir komputer</p>
          </div>
        </div>
      </motion.div>

      {/* FILTER & SEARCH BAR */}
      <motion.div variants={item} className="catalog-toolbar">
        <div className="catalog-search-box">
          <Search size={16} />
          <input
            type="text"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder="Cari jenis produk, material bahan, metode, atau kategori..."
          />
        </div>

        <div className="catalog-filter-tabs">
          <button
            type="button"
            className={activeCategory === "all" ? "active" : ""}
            onClick={() => setActiveCategory("all")}
          >
            Semua ({categoryCounts.all})
          </button>
          <button
            type="button"
            className={activeCategory === "kaos_polo" ? "active" : ""}
            onClick={() => setActiveCategory("kaos_polo")}
          >
            Kaos &amp; Polo ({categoryCounts.kaos_polo})
          </button>
          <button
            type="button"
            className={activeCategory === "jersey" ? "active" : ""}
            onClick={() => setActiveCategory("jersey")}
          >
            Jersey ({categoryCounts.jersey})
          </button>
          <button
            type="button"
            className={activeCategory === "aksesoris" ? "active" : ""}
            onClick={() => setActiveCategory("aksesoris")}
          >
            Aksesoris &amp; Tote Bag ({categoryCounts.aksesoris})
          </button>
        </div>

        <select
          className="catalog-filter-select"
          value={sortBy}
          onChange={(e) => setSortBy(e.target.value)}
        >
          <option value="popular">Urutan Katalog</option>
          <option value="price_asc">Harga Terendah</option>
          <option value="price_desc">Harga Tertinggi</option>
          <option value="name_asc">Nama A–Z</option>
        </select>

        <button
          type="button"
          className="btn-catalog-reset"
          onClick={() => {
            setSearchQuery("");
            setActiveCategory("all");
            setSortBy("popular");
          }}
        >
          <SlidersHorizontal size={15} />
          <span>Reset</span>
        </button>
      </motion.div>

      {/* LOADING / ERROR / PRODUCT GRID */}
      <motion.div variants={item}>
        {loading ? (
          <div className="catalog-state-box">
            Memuat master data katalog produk dari database...
          </div>
        ) : error ? (
          <div className="catalog-state-box error">
            <AlertCircle size={18} />
            <span>{error}</span>
            <button
              type="button"
              onClick={() => {
                setLoading(true);
                setError("");
                fetchCatalog();
              }}
            >
              <RefreshCw size={14} /> Coba Lagi
            </button>
          </div>
        ) : filteredProducts.length === 0 ? (
          <div className="catalog-state-box">
            Tidak ada produk atau material yang cocok dengan pencarian Anda.
          </div>
        ) : (
          <div className="catalog-products-grid">
            {filteredProducts.map((prod) => {
              const theme = getProductVisualTheme(prod.code, prod.name);
              const IconComp = theme.Icon;
              const methodsText =
                prod.methods && prod.methods.length > 0
                  ? prod.methods
                      .map((m) =>
                        m.toLowerCase().includes("bordir") ? "Bordir" : "Sablon"
                      )
                      .filter((v, i, arr) => arr.indexOf(v) === i)
                      .join(" / ")
                  : "Sablon / Custom";

              return (
                <motion.div
                  key={prod.id}
                  className="catalog-product-card"
                  initial={{ opacity: 0, y: 10 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.22 }}
                >
                  {/* ILLUSTRATION BANNER */}
                  <div
                    className="catalog-card-banner"
                    style={{ backgroundColor: theme.bg }}
                  >
                    <span
                      className="catalog-banner-code"
                      style={{ color: theme.color }}
                    >
                      {theme.badge}
                    </span>
                    <div
                      className="catalog-banner-icon"
                      style={{ color: theme.color }}
                    >
                      <IconComp size={36} strokeWidth={1.6} />
                    </div>
                  </div>

                  {/* CARD BODY */}
                  <div className="catalog-card-body">
                    <div className="catalog-card-meta">
                      <span
                        className={`catalog-status-pill ${
                          prod.is_active ? "active" : "inactive"
                        }`}
                      >
                        <span className="dot" />
                        {prod.is_active ? "Aktif" : "Nonaktif"}
                      </span>
                      <span className="catalog-type-code">{prod.code}</span>
                    </div>

                    {/* JENIS PRODUK */}
                    <h3 className="catalog-product-title">{prod.name}</h3>
                    <p className="catalog-product-method">{methodsText}</p>

                    {/* DAFTAR MATERIAL TERPISAH */}
                    <div className="catalog-materials-wrap">
                      <span className="catalog-materials-label">
                        <Layers size={11} /> Material tersedia:
                      </span>
                      <div className="catalog-materials-chips">
                        {prod.materials && prod.materials.length > 0 ? (
                          prod.materials.map((mat) => (
                            <span key={mat.id} className="catalog-mat-chip">
                              {mat.name}
                            </span>
                          ))
                        ) : (
                          <span className="catalog-mat-chip muted">
                            Custom / Belum diatur
                          </span>
                        )}
                      </div>
                    </div>

                    {/* PRICE ROW */}
                    <div className="catalog-price-row">
                      <span>Harga mulai dari</span>
                      <strong>
                        {prod.starting_price !== null
                          ? `Rp${formatCurrency(prod.starting_price)}`
                          : "Harga Kustom"}
                      </strong>
                    </div>

                    {/* ACTION BUTTON */}
                    <button
                      type="button"
                      className="btn-manage-product"
                      onClick={() => openManageProduct(prod)}
                    >
                      <span>Kelola Produk</span>
                      <ArrowRight size={14} />
                    </button>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </motion.div>

      {/* REFERENSI WARNA SECTION */}
      <motion.div variants={item} className="catalog-colors-section">
        <div className="catalog-colors-header">
          <div>
            <h3>Referensi warna</h3>
            <p>
              Contoh warna resmi dari katalog produk QA&apos;OS ({stats.activeColors}{" "}
              warna aktif)
            </p>
          </div>

          <button
            type="button"
            className="btn-manage-colors"
            onClick={() => setIsColorModalOpen(true)}
          >
            <span>Kelola warna</span>
            <ArrowRight size={14} />
          </button>
        </div>

        <div className="catalog-colors-swatches">
          {previewColors.map((col) => (
            <div key={col.id} className="catalog-swatch-item">
              <div
                className="catalog-swatch-circle"
                style={{
                  backgroundColor: col.hex_code || "#e5e7eb",
                  border:
                    col.hex_code?.toUpperCase() === "#FFFFFF"
                      ? "1.5px solid #d1d5db"
                      : "1.5px solid rgba(15, 23, 42, 0.08)",
                }}
                title={`${col.name} (${col.hex_code})`}
              />
              <span>{col.name}</span>
            </div>
          ))}
        </div>
      </motion.div>

      {/* MODAL 1: TAMBAH PRODUK & MATERIAL (MULTI-MATERIAL + TIPE LENGAN OPSIONAL) */}
      <AnimatePresence>
        {isAddModalOpen && (
          <motion.div
            className="cat-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsAddModalOpen(false)}
          >
            <motion.div
              className="cat-modal-box"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cat-modal-header">
                <div className="cat-modal-title">
                  <div className="cat-modal-icon">
                    <Sparkles size={16} />
                  </div>
                  <div>
                    <h2>Tambah Produk &amp; Material Katalog</h2>
                    <p>
                      Jenis produk dan material dipisah agar otomatis sinkron
                      dengan dropdown formulir pesanan.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cat-modal-close"
                  onClick={() => setIsAddModalOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleCreateProductSubmit} className="cat-modal-body">
                <div className="cat-grid-2">
                  {/* FIELD 1: JENIS PRODUK */}
                  <div className="cat-field">
                    <label>
                      Jenis Produk <span className="req">*</span>
                    </label>
                    {!isCustomProductType ? (
                      <select
                        value={newProductType}
                        onChange={(e) => {
                          if (e.target.value === "__NEW__") {
                            setIsCustomProductType(true);
                            setNewProductType("");
                          } else {
                            setNewProductType(e.target.value);
                          }
                        }}
                        required
                      >
                        <option value="">Pilih jenis produk</option>
                        {hasCustomProductOption && (
                          <option value={newProductType.trim()}>
                            {newProductType.trim()} (Baru)
                          </option>
                        )}
                        {catalog.products.map((p) => (
                          <option key={p.id} value={p.name}>
                            {p.name}
                          </option>
                        ))}
                        <option value="__NEW__">+ Tambah Jenis Produk Baru...</option>
                      </select>
                    ) : (
                      <div className="cat-inline-add">
                        <input
                          type="text"
                          value={newProductType}
                          onChange={(e) => setNewProductType(e.target.value)}
                          placeholder="Ketik jenis produk baru (misal: Hoodie)"
                          required
                          autoFocus
                        />
                        <button
                          type="button"
                          className="btn-cat-inline"
                          onClick={() => {
                            setNewProductType((prev) => prev.trim());
                            setIsCustomProductType(false);
                          }}
                        >
                          Pakai
                        </button>
                      </div>
                    )}
                    <small>
                      Jika jenis produk sudah ada, material baru akan ditambahkan
                      ke produk tersebut.
                    </small>
                  </div>

                  {/* FIELD 2: MULTI-MATERIAL / BAHAN */}
                  <div className="cat-field">
                    <label>
                      Material / Bahan <span className="req">*</span>
                    </label>
                    <div className="cat-inline-add">
                      {!isCustomMaterialName ? (
                        <select
                          value={newMaterialName}
                          onChange={(e) => {
                            if (e.target.value === "__NEW__") {
                              setIsCustomMaterialName(true);
                              setNewMaterialName("");
                            } else {
                              setNewMaterialName(e.target.value);
                            }
                          }}
                        >
                          <option value="">Pilih material / bahan</option>
                          {hasCustomMaterialOption && (
                            <option value={newMaterialName.trim()}>
                              {newMaterialName.trim()} (Baru)
                            </option>
                          )}
                          {catalog.materials
                            .filter(
                              (m) =>
                                !newMaterialsList.some(
                                  (added) =>
                                    added.toLowerCase() === m.name.toLowerCase()
                                )
                            )
                            .map((m) => (
                              <option key={m.id} value={m.name}>
                                {m.name}
                              </option>
                            ))}
                          <option value="__NEW__">+ Tambah Material Baru...</option>
                        </select>
                      ) : (
                        <input
                          type="text"
                          value={newMaterialName}
                          onChange={(e) => setNewMaterialName(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === "Enter") {
                              e.preventDefault();
                              handleAddNewMaterialChip();
                            }
                          }}
                          placeholder="Ketik material baru (misal: Fleece)"
                          autoFocus
                        />
                      )}
                      <button
                        type="button"
                        className="btn-cat-inline"
                        onClick={handleAddNewMaterialChip}
                      >
                        + Tambah
                      </button>
                    </div>

                    {newMaterialsList.length > 0 && (
                      <div
                        className="cat-chip-editor"
                        style={{ marginTop: "8px", marginBottom: "2px" }}
                      >
                        {newMaterialsList.map((mat) => (
                          <span key={mat} className="cat-removable-chip">
                            {mat}
                            <button
                              type="button"
                              onClick={() => handleRemoveNewMaterialChip(mat)}
                              aria-label={`Hapus ${mat}`}
                            >
                              <X size={12} />
                            </button>
                          </span>
                        ))}
                      </div>
                    )}

                    <small>
                      Bisa menambahkan lebih dari 1 material untuk satu jenis produk.
                    </small>
                  </div>
                </div>

                {/* TIPE LENGAN (OPSIONAL) */}
                <div className="cat-subbox" style={{ marginTop: "12px" }}>
                  <label className="cat-subbox-title">
                    Tipe Lengan Tersedia (Opsional — kosongkan jika tanpa lengan)
                  </label>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px",
                      marginTop: "6px",
                    }}
                  >
                    {SLEEVE_OPTIONS.map((sleeve) => {
                      const active = newSleeveTypes.includes(sleeve);
                      return (
                        <button
                          key={sleeve}
                          type="button"
                          onClick={() => toggleNewSleeve(sleeve)}
                          style={{
                            padding: "5px 10px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 500,
                            border: active
                              ? "1px solid #2563eb"
                              : "1px solid #e2e8f0",
                            backgroundColor: active ? "#eff6ff" : "#ffffff",
                            color: active ? "#1d4ed8" : "#475569",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          {active && <Check size={12} />}
                          {sleeve}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div className="cat-grid-3" style={{ marginTop: "12px" }}>
                  <div className="cat-field">
                    <label>Harga Mulai Dari (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={newStartingPrice}
                      onChange={(e) => setNewStartingPrice(e.target.value)}
                      placeholder="50000"
                    />
                  </div>

                  <div className="cat-field">
                    <label>Estimasi Produksi (Hari)</label>
                    <input
                      type="number"
                      min="1"
                      value={newLeadDays}
                      onChange={(e) => setNewLeadDays(e.target.value)}
                    />
                  </div>

                  <div className="cat-field">
                    <label>Metode Cetak Utama</label>
                    <select
                      value={newDefaultMethod}
                      onChange={(e) => setNewDefaultMethod(e.target.value)}
                    >
                      <option value="Sablon DTF">Sablon DTF</option>
                      <option value="Sablon UV">Sablon UV</option>
                      <option value="Sablon Polyflex Glow in The Dark">Sablon Polyflex Glow in The Dark</option>
                      <option value="Sablon Polyflex Bludru">Sablon Polyflex Bludru</option>
                      <option value="Sablon Polyflex Metallic">Sablon Polyflex Metallic</option>
                      <option value="Bordir Komputer">Bordir Komputer</option>
                      <option value="Jersey">Jersey</option>
                      <option value="lainnya">Lainnya</option>
                    </select>
                  </div>
                </div>

                <div className="cat-field" style={{ marginTop: "12px" }}>
                  <label>Deskripsi Singkat Produk (Opsional)</label>
                  <textarea
                    rows={2}
                    value={newDescription}
                    onChange={(e) => setNewDescription(e.target.value)}
                    placeholder="Keterangan karakteristik produk atau spesifikasi standar..."
                  />
                </div>

                <div className="cat-modal-footer">
                  <button
                    type="button"
                    className="btn-cat-secondary"
                    onClick={() => setIsAddModalOpen(false)}
                  >
                    Batal
                  </button>
                  <button
                    type="submit"
                    className="btn-cat-submit"
                    disabled={saving}
                  >
                    <Check size={15} />
                    {saving ? "Menyimpan..." : "Simpan ke Katalog"}
                  </button>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 2: KELOLA PRODUK, MATERIAL & KONFIGURASI CETAK */}
      <AnimatePresence>
        {managedProduct && (
          <motion.div
            className="cat-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setManagedProduct(null)}
          >
            <motion.div
              className="cat-modal-box wide"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cat-modal-header">
                <div className="cat-modal-title">
                  <div className="cat-modal-icon">
                    <Tag size={16} />
                  </div>
                  <div>
                    <h2>Kelola Produk — {managedProduct.name}</h2>
                    <p>
                      Atur info produk, daftar material bahan, dan area sablon /
                      bordir yang tersedia.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cat-modal-close"
                  onClick={() => setManagedProduct(null)}
                >
                  <X size={16} />
                </button>
              </div>

              <form onSubmit={handleSaveManagedProduct} className="cat-modal-body">
                <div className="cat-grid-3">
                  <div className="cat-field">
                    <label>Nama Jenis Produk</label>
                    <input
                      type="text"
                      value={editName}
                      onChange={(e) => setEditName(e.target.value)}
                      required
                    />
                  </div>

                  <div className="cat-field">
                    <label>Harga Mulai Dari (Rp)</label>
                    <input
                      type="number"
                      min="0"
                      value={editPrice}
                      onChange={(e) => setEditPrice(e.target.value)}
                      placeholder="Kosongkan jika harga kustom"
                    />
                  </div>

                  <div className="cat-field">
                    <label>Status Katalog</label>
                    <select
                      value={editIsActive ? "active" : "inactive"}
                      onChange={(e) =>
                        setEditIsActive(e.target.value === "active")
                      }
                    >
                      <option value="active">Aktif (Tampil di Form)</option>
                      <option value="inactive">Nonaktif</option>
                    </select>
                  </div>
                </div>

                {/* KELOLA DAFTAR MATERIAL UNTUK PRODUK INI */}
                <div className="cat-subbox" style={{ marginTop: "14px" }}>
                  <label className="cat-subbox-title">
                    Daftar Material Bahan ({editMaterials.length})
                  </label>
                  <div className="cat-chip-editor">
                    {editMaterials.map((mat) => (
                      <span key={mat} className="cat-removable-chip">
                        {mat}
                        <button
                          type="button"
                          onClick={() => handleRemoveMaterialChip(mat)}
                          aria-label={`Hapus ${mat}`}
                        >
                          <X size={12} />
                        </button>
                      </span>
                    ))}
                  </div>

                  <div className="cat-inline-add">
                    {!isCustomManageMaterial ? (
                      <select
                        className="cat-field-select-inline"
                        value={materialInputToAdd}
                        onChange={(e) => {
                          if (e.target.value === "__NEW__") {
                            setIsCustomManageMaterial(true);
                            setMaterialInputToAdd("");
                          } else {
                            setMaterialInputToAdd(e.target.value);
                          }
                        }}
                      >
                        <option value="">Pilih material untuk ditambahkan...</option>
                        {catalog.materials
                          .filter(
                            (m) =>
                              !editMaterials.some(
                                (existing) =>
                                  existing.toLowerCase() === m.name.toLowerCase()
                              )
                          )
                          .map((m) => (
                            <option key={m.id} value={m.name}>
                              {m.name}
                            </option>
                          ))}
                        <option value="__NEW__">+ Ketik Material Baru...</option>
                      </select>
                    ) : (
                      <>
                        <input
                          type="text"
                          value={materialInputToAdd}
                          onChange={(e) => setMaterialInputToAdd(e.target.value)}
                          placeholder="Ketik nama material baru..."
                          autoFocus
                        />
                        <button
                          type="button"
                          className="btn-cat-secondary"
                          style={{ padding: "7px 10px", fontSize: "12px" }}
                          onClick={() => {
                            setIsCustomManageMaterial(false);
                            setMaterialInputToAdd("");
                          }}
                        >
                          Batal
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      className="btn-cat-inline"
                      onClick={handleAddMaterialChip}
                    >
                      + Tambah Bahan
                    </button>
                  </div>
                </div>

                {/* KELOLA TIPE LENGAN UNTUK PRODUK INI */}
                <div className="cat-subbox" style={{ marginTop: "14px" }}>
                  <label className="cat-subbox-title">
                    Tipe Lengan Tersedia (Opsional — kosongkan jika produk tanpa lengan)
                  </label>
                  <div
                    style={{
                      display: "flex",
                      flexWrap: "wrap",
                      gap: "6px",
                      marginTop: "6px",
                    }}
                  >
                    {SLEEVE_OPTIONS.map((sleeve) => {
                      const active = editSleeveTypes.includes(sleeve);
                      return (
                        <button
                          key={sleeve}
                          type="button"
                          onClick={() => toggleEditSleeve(sleeve)}
                          style={{
                            padding: "5px 10px",
                            borderRadius: "999px",
                            fontSize: "12px",
                            fontWeight: 500,
                            border: active
                              ? "1px solid #2563eb"
                              : "1px solid #e2e8f0",
                            backgroundColor: active ? "#eff6ff" : "#ffffff",
                            color: active ? "#1d4ed8" : "#475569",
                            cursor: "pointer",
                            display: "inline-flex",
                            alignItems: "center",
                            gap: "4px",
                          }}
                        >
                          {active && <Check size={12} />}
                          {sleeve}
                        </button>
                      );
                    })}
                  </div>
                </div>

                {/* UKURAN DAN HARGA PER METODE CETAK / BORDIR */}
                <div className="cat-subbox cat-size-setup" style={{ marginTop: "14px" }}>
                  <div className="cat-size-setup-heading">
                    <div>
                      <label className="cat-subbox-title">Ukuran dan Harga per Metode Cetak / Bordir</label>
                      <p>Setiap konfigurasi area memiliki harga satuan dan grosir sendiri untuk tiap material, tipe lengan, dan ukuran.</p>
                    </div>
                    <strong>{editSizeRows.filter((row) => row.unitPrice !== "" && row.wholesalePrice !== "").length} harga aktif</strong>
                  </div>
                  <div className="cat-size-setup-add">
                    <select value={setupMaterial} onChange={(e) => setSetupMaterial(e.target.value)}>
                      <option value="">Semua material</option>
                      {editMaterials.map((material) => <option key={material} value={material}>{material}</option>)}
                    </select>
                    <select value={setupSleeveType} onChange={(e) => setSetupSleeveType(e.target.value)}>
                      <option value="">Tanpa tipe lengan</option>
                      {catalog.sleeveTypes
                        .filter((sleeve) => editSleeveTypes.includes(sleeve.name))
                        .map((sleeve) => <option key={sleeve.id} value={sleeve.id}>{sleeve.name}</option>)}
                    </select>
                    <button
                      type="button"
                      className="btn-cat-inline"
                      disabled={!setupMaterial || !catalog.sizes.length || !(managedProduct.printConfigs || []).length}
                      onClick={() => handleAddSizeVariant(setupMaterial, setupSleeveType)}
                    >
                      + Tambah Semua Ukuran
                    </button>
                  </div>
                  {!managedProduct.printConfigs?.length && <p className="cat-size-empty">Tambahkan konfigurasi cetak atau bordir di bawah sebelum mengatur harga.</p>}
                  {visibleSizeRows.length > 0 ? (
                    <div className="cat-size-rows">
                      <div className="cat-size-row cat-size-row-header">
                        <span>Metode / posisi / ukuran</span><span>Harga satuan (Rp)</span><span>Harga grosir (Rp)</span><span />
                      </div>
                      {visibleSizeRows.map((row) => {
                        const size = catalog.sizes.find((item) => String(item.id) === String(row.sizeId));
                        const sleeve = catalog.sleeveTypes.find((item) => String(item.id) === String(row.sleeveTypeId));
                        const sleeveLabel = sleeve?.name && !["none", "na"].includes(sleeve.name.toLowerCase())
                          ? sleeve.name
                          : "";
                        const config = (managedProduct.printConfigs || []).find((item) => String(item.print_config_id) === String(row.printConfigId));
                        return (
                          <div className="cat-size-row" key={`${row.materialName}:${row.sleeveTypeId || "none"}:${row.sizeId}:${row.printConfigId}`}>
                            <span className="cat-size-label">{config ? `${config.custom_method} ${config.code} · ` : "Konfigurasi · "}{row.materialName}{sleeveLabel && ` · ${sleeveLabel}`} · {size?.code || "Ukuran"}</span>
                            <input
                              type="number" min="0" value={row.unitPrice} placeholder="Harga satuan"
                              aria-label={`Harga satuan ${config?.custom_method || ""} ${config?.code || ""} ${row.materialName} ${size?.code || ""}`}
                              onChange={(e) => setEditSizeRows((rows) => rows.map((item) => item === row ? { ...item, unitPrice: e.target.value } : item))}
                            />
                            <input
                              type="number" min="0" value={row.wholesalePrice} placeholder="Harga grosir"
                              aria-label={`Harga grosir ${config?.custom_method || ""} ${config?.code || ""} ${row.materialName} ${size?.code || ""}`}
                              onChange={(e) => setEditSizeRows((rows) => rows.map((item) => item === row ? { ...item, wholesalePrice: e.target.value } : item))}
                            />
                            <button type="button" className="cat-size-remove" aria-label={`Hapus ukuran ${size?.code || ""}`} onClick={() => setEditSizeRows((rows) => rows.filter((item) => item !== row))}>
                              <X size={14} />
                            </button>
                          </div>
                        );
                      })}
                    </div>
                  ) : (
                    <p className="cat-size-empty">Belum ada ukuran dan harga yang diatur untuk produk ini.</p>
                  )}
                </div>

                {/* DAFTAR KONFIGURASI SABLON / BORDIR PRODUK INI */}
                <div className="cat-subbox" style={{ marginTop: "14px" }}>
                  <label className="cat-subbox-title">
                    Konfigurasi Area Sablon / Bordir (
                    {managedProduct.printConfigs?.length || 0})
                  </label>

                  <div className="cat-config-list">
                    {(managedProduct.printConfigs || []).map((cfg) => (
                      <div key={cfg.id} className="cat-config-item">
                        <span className="cat-cfg-code">{cfg.code}</span>
                        <span className="cat-cfg-desc">{cfg.print_details}</span>
                        <span className="cat-cfg-method">{cfg.custom_method}</span>
                        <button
                          type="button"
                          className="cat-config-remove"
                          aria-label={`Hapus konfigurasi ${cfg.custom_method} ${cfg.code}`}
                          title="Hapus konfigurasi"
                          disabled={saving}
                          onClick={() => setDeleteTarget({
                            type: "printConfig",
                            productId: managedProduct.id,
                            item: cfg,
                          })}
                        >
                          <Trash2 size={14} />
                        </button>
                      </div>
                    ))}
                  </div>

                  <div className="cat-inline-add-3" style={{ marginTop: "10px" }}>
                    <input
                      type="text"
                      value={newCfgCode}
                      onChange={(e) => setNewCfgCode(e.target.value)}
                      placeholder="Kode (misal: A10)"
                    />
                    <select
                      value={newCfgMethod}
                      onChange={(e) => setNewCfgMethod(e.target.value)}
                    >
                      <option value="Sablon DTF">Sablon DTF</option>
                      <option value="Sablon UV">Sablon UV</option>
                      <option value="Sablon Polyflex Glow in The Dark">Sablon Polyflex Glow in The Dark</option>
                      <option value="Sablon Polyflex Bludru">Sablon Polyflex Bludru</option>
                      <option value="Sablon Polyflex Metallic">Sablon Polyflex Metallic</option>
                      <option value="Bordir Komputer">Bordir Komputer</option>
                      <option value="Jersey">Jersey</option>
                      <option value="lainnya">Lainnya</option>
                    </select>
                    <input
                      type="text"
                      value={newCfgDetails}
                      onChange={(e) => setNewCfgDetails(e.target.value)}
                      placeholder="Keterangan area cetak..."
                    />
                    <button
                      type="button"
                      className="btn-cat-inline"
                      onClick={handleAddPrintConfig}
                      disabled={saving}
                    >
                      + Tambah Kode
                    </button>
                  </div>
                </div>

                <div
                  className="cat-modal-footer"
                  style={{ justifyContent: "space-between" }}
                >
                  <button
                    type="button"
                    className="btn-cat-secondary"
                    style={{
                      color: "#dc2626",
                      borderColor: "#fecaca",
                      backgroundColor: "#fef2f2",
                      display: "inline-flex",
                      alignItems: "center",
                      gap: "6px",
                    }}
                    onClick={() =>
                      setDeleteTarget({ type: "product", item: managedProduct })
                    }
                    disabled={saving}
                  >
                    <Trash2 size={14} />
                    Hapus Produk
                  </button>

                  <div style={{ display: "flex", gap: "8px" }}>
                    <button
                      type="button"
                      className="btn-cat-secondary"
                      onClick={() => setManagedProduct(null)}
                    >
                      Tutup
                    </button>
                    <button
                      type="submit"
                      className="btn-cat-submit"
                      disabled={saving}
                    >
                      <Check size={15} />
                      {saving ? "Menyimpan..." : "Simpan Perubahan Produk"}
                    </button>
                  </div>
                </div>
              </form>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL 3: KELOLA REFERENSI WARNA */}
      <AnimatePresence>
        {isColorModalOpen && (
          <motion.div
            className="cat-modal-backdrop"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => setIsColorModalOpen(false)}
          >
            <motion.div
              className="cat-modal-box wide"
              initial={{ opacity: 0, y: 16, scale: 0.96 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.96 }}
              transition={{ type: "spring", stiffness: 360, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cat-modal-header">
                <div className="cat-modal-title">
                  <div className="cat-modal-icon">
                    <Palette size={16} />
                  </div>
                  <div>
                    <h2>Kelola Referensi Warna Katalog</h2>
                    <p>
                      Warna aktif di bawah ini otomatis muncul pada form pesanan
                      dan modal edit pesanan.
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cat-modal-close"
                  onClick={() => setIsColorModalOpen(false)}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="cat-modal-body">
                <form onSubmit={handleAddColorSubmit} className="cat-color-form">
                  <input
                    type="number"
                    min="1"
                    value={colorNumberInput}
                    onChange={(e) => setColorNumberInput(e.target.value)}
                    placeholder="No."
                    style={{ maxWidth: "72px" }}
                  />
                  <input
                    type="text"
                    value={colorNameInput}
                    onChange={(e) => setColorNameInput(e.target.value)}
                    placeholder="Nama warna baru (misal: Sage Olive)"
                    required
                  />
                  <input
                    type="color"
                    value={colorHexInput}
                    onChange={(e) => setColorHexInput(e.target.value)}
                    className="cat-color-picker"
                    title="Pilih kode warna"
                  />
                  <button
                    type="submit"
                    className="btn-cat-submit"
                    disabled={saving}
                  >
                    <Plus size={14} /> Tambah Warna
                  </button>
                </form>

                <div className="cat-colors-grid-modal">
                  {catalog.colors.map((c) => (
                    <div
                      key={c.id}
                      className={`cat-color-pill-card ${
                        c.is_active ? "" : "inactive"
                      }`}
                    >
                      <span
                        className="cat-color-dot"
                        style={{ backgroundColor: c.hex_code || "#9ca3af" }}
                      />
                      <div className="cat-color-info">
                        <strong>
                          {c.catalog_number ? `#${c.catalog_number} ` : ""}
                          {c.name}
                        </strong>
                        <small>{c.hex_code || "Kustom"}</small>
                      </div>
                      <div
                        style={{
                          display: "flex",
                          alignItems: "center",
                          gap: "6px",
                        }}
                      >
                        <button
                          type="button"
                          onClick={() => handleToggleColorActive(c)}
                          className="cat-color-toggle"
                        >
                          {c.is_active ? "Aktif" : "Nonaktif"}
                        </button>
                        <button
                          type="button"
                          onClick={() =>
                            setDeleteTarget({ type: "color", item: c })
                          }
                          className="cat-color-toggle"
                          title={`Hapus warna ${c.name}`}
                          style={{
                            color: "#dc2626",
                            borderColor: "#fecaca",
                            backgroundColor: "#fef2f2",
                            padding: "4px 6px",
                            display: "inline-flex",
                            alignItems: "center",
                          }}
                          disabled={saving}
                        >
                          <Trash2 size={12} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="cat-modal-footer">
                  <button
                    type="button"
                    className="btn-catalog-primary"
                    onClick={() => setIsColorModalOpen(false)}
                  >
                    Selesai
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* MODAL KONFIRMASI HAPUS (UI KUSTOM) */}
      <AnimatePresence>
        {deleteTarget && (
          <motion.div
            className="cat-modal-backdrop"
            style={{ zIndex: 1200 }}
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            onClick={() => !saving && setDeleteTarget(null)}
          >
            <motion.div
              className="cat-modal-box"
              style={{ maxWidth: "420px" }}
              initial={{ opacity: 0, y: 16, scale: 0.95 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: 12, scale: 0.95 }}
              transition={{ type: "spring", stiffness: 380, damping: 28 }}
              onClick={(e) => e.stopPropagation()}
            >
              <div className="cat-modal-header">
                <div className="cat-modal-title">
                  <div
                    className="cat-modal-icon"
                    style={{
                      backgroundColor: "#fef2f2",
                      color: "#dc2626",
                    }}
                  >
                    <AlertTriangle size={18} />
                  </div>
                  <div>
                    <h2>
                      {deleteTarget.type === "product"
                        ? "Hapus Jenis Produk?"
                        : deleteTarget.type === "color"
                          ? "Hapus Referensi Warna?"
                          : "Hapus Konfigurasi Cetak?"}
                    </h2>
                    <p>Tindakan ini tidak dapat dibatalkan.</p>
                  </div>
                </div>
                <button
                  type="button"
                  className="cat-modal-close"
                  onClick={() => setDeleteTarget(null)}
                  disabled={saving}
                >
                  <X size={16} />
                </button>
              </div>

              <div className="cat-modal-body">
                <p
                  style={{
                    fontSize: "13.5px",
                    lineHeight: 1.55,
                    color: "#334155",
                    margin: 0,
                  }}
                >
                  {deleteTarget.type === "product" ? (
                    <>
                      Anda yakin ingin menghapus produk{" "}
                      <strong>&ldquo;{deleteTarget.item.name}&rdquo;</strong> beserta
                      relasi material dan konfigurasi cetaknya dari katalog?
                    </>
                  ) : deleteTarget.type === "color" ? (
                    <>
                      Anda yakin ingin menghapus warna{" "}
                      <strong>
                        &ldquo;
                        {deleteTarget.item.catalog_number
                          ? `#${deleteTarget.item.catalog_number} `
                          : ""}
                        {deleteTarget.item.name}
                        &rdquo;
                      </strong>{" "}
                      dari daftar referensi warna katalog?
                    </>
                  ) : (
                    <>
                      Hapus konfigurasi <strong>&ldquo;{deleteTarget.item.custom_method} {deleteTarget.item.code}&rdquo;</strong> dari produk <strong>&ldquo;{managedProduct?.name}&rdquo;</strong>? Harga katalog terkait ikut dihapus. Riwayat pesanan lama tetap tersimpan.
                    </>
                  )}
                </p>

                <div
                  className="cat-modal-footer"
                  style={{ marginTop: "18px", paddingTop: "14px" }}
                >
                  <button
                    type="button"
                    className="btn-cat-secondary"
                    onClick={() => setDeleteTarget(null)}
                    disabled={saving}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    className="btn-cat-submit"
                    style={{
                      backgroundColor: "#dc2626",
                      borderColor: "#dc2626",
                    }}
                    onClick={handleConfirmDelete}
                    disabled={saving}
                  >
                    <Trash2 size={14} />
                    {saving
                      ? "Menghapus..."
                      : deleteTarget.type === "printConfig" ? "Ya, Hapus Konfigurasi" : "Ya, Hapus Permanen"}
                  </button>
                </div>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* TOAST FEEDBACK */}
      <ActionFeedbackModal
        isOpen={Boolean(feedback)}
        onClose={() => setFeedback(null)}
        variant={feedback?.type === "error" ? "danger" : "success"}
        title={feedback?.title || ""}
        message={feedback?.message || ""}
      />
    </PageTransition>
  );
}
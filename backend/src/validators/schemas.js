const Joi = require("joi");

// 1. AUTH SCHEMAS
const loginSchema = Joi.object({
  identifier: Joi.string().trim().min(3).optional(),
  email: Joi.string().trim().optional(),
  username: Joi.string().trim().optional(),
  password: Joi.string().min(4).required(),
});

// 2. ORDER SCHEMAS (Sesuai payload CreateOrderModal & EditOrderModal)
const createOrderSchema = Joi.object({
  customer_name: Joi.string().trim().min(2).required().messages({
    "string.empty": "Nama pelanggan wajib diisi",
    "any.required": "Nama pelanggan wajib diisi",
  }),
  customer_phone: Joi.string().trim().allow("", null).optional(),
  deadline: Joi.string().trim().allow("", null).optional(),
  items: Joi.array().min(1).optional(),
});

const updateOrderSchema = Joi.object({
  customer_name: Joi.string().trim().min(2).optional(),
  customer_phone: Joi.string().trim().allow("", null).optional(),
  deadline: Joi.string().trim().allow("", null).optional(),
  items: Joi.array().optional(),
});

const updateOrderStatusSchema = Joi.object({
  status: Joi.string().trim().min(2).required().messages({
    "string.empty": "Status pesanan wajib diisi",
    "any.required": "Status pesanan wajib diisi",
  }),
});

const createPaymentSchema = Joi.object({
  payment_stage: Joi.string().valid("DP", "FINAL", "FULL").required(),
  amount: Joi.number().positive().required(),
  payment_method: Joi.string().trim().min(1).max(60).required(),
  paid_at: Joi.date().iso().required(),
});

const rejectPaymentSchema = Joi.object({
  reason: Joi.string().trim().min(3).max(500).required(),
});

// 3. DOCUMENT SCHEMAS (Sesuai payload createDocumentModal)
const createDocumentSchema = Joi.object({
  order_id: Joi.alternatives().try(Joi.number(), Joi.string()).required(),
  type: Joi.string().trim().required(),
  dp_percentage: Joi.number().min(0).max(100).allow(null).optional(),
  notes: Joi.string().trim().allow("", null).optional(),
});

// 4. CATALOG SCHEMAS (Sesuai payload CatalogPage)
const createProductSchema = Joi.object({
  productType: Joi.string().trim().min(1).required().messages({
    "string.empty": "Jenis produk wajib diisi",
    "any.required": "Jenis produk wajib diisi",
  }),
  materialName: Joi.string().trim().min(1).required().messages({
    "string.empty": "Material / bahan wajib diisi",
    "any.required": "Material / bahan wajib diisi",
  }),
  description: Joi.string().trim().allow("", null).optional(),
  startingPrice: Joi.alternatives()
    .try(Joi.number().min(0), Joi.string().allow("", null))
    .optional(),
  estimatedLeadDays: Joi.alternatives()
    .try(Joi.number().integer().min(1), Joi.string().allow("", null))
    .optional(),
  grosirMinQty: Joi.alternatives()
    .try(Joi.number().integer().min(1), Joi.string().allow("", null))
    .optional(),
  defaultMethod: Joi.string().trim().allow("", null).optional(),
});

const updateProductSchema = Joi.object({
  name: Joi.string().trim().min(1).required().messages({
    "string.empty": "Nama jenis produk wajib diisi",
    "any.required": "Nama jenis produk wajib diisi",
  }),
  description: Joi.string().trim().allow("", null).optional(),
  startingPrice: Joi.alternatives()
    .try(Joi.number().min(0), Joi.string().allow("", null))
    .optional(),
  estimatedLeadDays: Joi.alternatives()
    .try(Joi.number().integer().min(1), Joi.string().allow("", null))
    .optional(),
  isActive: Joi.boolean().optional(),
  materials: Joi.array().items(Joi.string().trim()).optional(),
  availableSizes: Joi.array().items(Joi.object({
    materialName: Joi.string().trim().min(1).required(),
    sleeveTypeId: Joi.number().integer().positive().allow(null).required(),
    sizeId: Joi.number().integer().positive().required(),
  })).optional(),
  priceRules: Joi.array().items(Joi.object({
    materialName: Joi.string().trim().min(1).required(),
    sleeveTypeId: Joi.number().integer().positive().allow(null).required(),
    sizeId: Joi.number().integer().positive().required(),
    printConfigId: Joi.number().integer().positive().allow(null).required(),
    unitPrice: Joi.number().min(0).required(),
    wholesalePrice: Joi.number().min(0).required(),
  })).optional(),
});

const printConfigSchema = Joi.object({
  code: Joi.string().trim().min(1).required().messages({
    "string.empty": "Kode posisi wajib diisi",
    "any.required": "Kode posisi wajib diisi",
  }),
  customMethod: Joi.string().trim().allow("", null).optional(),
  printDetails: Joi.string().trim().min(1).required().messages({
    "string.empty": "Keterangan area cetak wajib diisi",
    "any.required": "Keterangan area cetak wajib diisi",
  }),
  isCustomPrice: Joi.boolean().optional(),
});

const colorSchema = Joi.object({
  id: Joi.number().integer().positive().optional(),
  name: Joi.string().trim().min(1).required().messages({
    "string.empty": "Nama warna wajib diisi",
    "any.required": "Nama warna wajib diisi",
  }),
  hexCode: Joi.string().trim().allow("", null).optional(),
  hex_code: Joi.string().trim().allow("", null).optional(),
  catalogNumber: Joi.alternatives()
    .try(Joi.number().integer().min(1), Joi.string().allow("", null))
    .optional(),
  isActive: Joi.boolean().optional(),
});

module.exports = {
  loginSchema,
  createOrderSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  createPaymentSchema,
  rejectPaymentSchema,
  createDocumentSchema,
  createProductSchema,
  updateProductSchema,
  printConfigSchema,
  colorSchema,
};

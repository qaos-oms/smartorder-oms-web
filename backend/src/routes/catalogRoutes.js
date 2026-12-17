const express = require("express");
const router = express.Router();
const { authenticateJWT, requireRoles } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate");
const {
  createProductSchema,
  updateProductSchema,
  printConfigSchema,
  colorSchema,
} = require("../validators/schemas");
const catalogController = require("../controllers/catalogController");

router.use(authenticateJWT, requireRoles("ADMIN", "OWNER"));

router.get("/", catalogController.getCatalog);
router.post("/products", validate(createProductSchema), catalogController.createProduct);
router.put("/products/:id", validate(updateProductSchema), catalogController.updateProduct);
router.delete("/products/:id", catalogController.deleteProduct);
router.post(
  "/products/:productId/print-configs",
  validate(printConfigSchema),
  catalogController.addPrintConfig
);
router.delete(
  "/products/:productId/print-configs/:printConfigId",
  catalogController.deletePrintConfig
);
router.post("/colors", validate(colorSchema), catalogController.saveColor);
router.delete("/colors/:id", catalogController.deleteColor);

module.exports = router;

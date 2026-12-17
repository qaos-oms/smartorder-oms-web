const express = require("express");
const router = express.Router();
const { authenticateJWT, requireRoles } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate");
const { createDocumentSchema } = require("../validators/schemas");
const {
  getAllDocuments,
  createDocument,
  downloadDocumentPdf,
  deleteDocument,
} = require("../controllers/documentController");

router.use(authenticateJWT, requireRoles("ADMIN", "OWNER"));

router.get("/", getAllDocuments);
router.post("/", validate(createDocumentSchema), createDocument);
router.get("/:id/download", downloadDocumentPdf);
router.delete("/:id", deleteDocument);

module.exports = router;

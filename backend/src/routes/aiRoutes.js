const express = require("express");
const { extractOrderText } = require("../controllers/aiController");
const { authenticateJWT, requireRoles } = require("../middleware/auth.middleware");

const router = express.Router();

router.use(authenticateJWT, requireRoles("ADMIN", "OWNER"));

router.post("/extract-orders", extractOrderText);

module.exports = router;

const express = require("express");
const router = express.Router();
const { authenticateJWT, requireRoles } = require("../middleware/auth.middleware");
const validate = require("../middleware/validate");
const {
  createOrderSchema,
  updateOrderSchema,
  updateOrderStatusSchema,
  createPaymentSchema,
  rejectPaymentSchema,
} = require("../validators/schemas");
const {
  createOrder,
  getAllOrders,
  getDeadlineNotifications,
  getOrderCatalog,
  getOrderById,
  predictOrderDuration,
  updateOrderStatus,
  updateOrderDetails,
  deleteOrder,
  createOrderPayment,
  rejectOrderPayment,
} = require("../controllers/orderController");

router.use(authenticateJWT, requireRoles("ADMIN", "OWNER"));

router.post("/", validate(createOrderSchema), createOrder);
router.get("/", getAllOrders);
router.get("/notifications", getDeadlineNotifications);
router.get("/catalog", getOrderCatalog);
router.post("/:id/prediction", predictOrderDuration);
router.get("/:id", getOrderById);
router.patch("/:id/status", validate(updateOrderStatusSchema), updateOrderStatus);
router.post("/:id/payments", validate(createPaymentSchema), createOrderPayment);
router.patch("/:id/payments/:paymentId/reject", validate(rejectPaymentSchema), rejectOrderPayment);
router.put("/:id", validate(updateOrderSchema), updateOrderDetails);
router.delete("/:id", deleteOrder);

module.exports = router;

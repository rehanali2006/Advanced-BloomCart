const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { verifyRazorpayWebhook, verifyRazorpayPayment } = require("../middleware.js");
const {
    createOrder,
    verifyPayment,
    myOrders,
    webhookHandler,
} = require("../controllers/payment.js");

// Razorpay webhook (raw body needed for signature verification)
router.post("/webhook", verifyRazorpayWebhook, wrapAsync(webhookHandler));

// Create Razorpay order from cart
router.get("/checkout", wrapAsync(createOrder));

// Payment success callback — verify signature middleware runs first
router.post("/verify", verifyRazorpayPayment, wrapAsync(verifyPayment));

// View orders
router.get("/", wrapAsync(myOrders));

module.exports = router;

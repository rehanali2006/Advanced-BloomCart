const express = require("express");
const router = express.Router();
const wrapAsync = require("../utils/wrapAsync.js");
const { viewCart, addToCart, removeFromCart, deleteFromCart } = require("../controllers/cart.js");

router.get("/", wrapAsync(viewCart));
router.post("/add/:flowerId", wrapAsync(addToCart));
router.post("/remove/:flowerId", wrapAsync(removeFromCart));
router.post("/delete/:flowerId", wrapAsync(deleteFromCart));

module.exports = router;

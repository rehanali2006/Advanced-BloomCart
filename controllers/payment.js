const Razorpay = require("razorpay");
const crypto = require("crypto");
const Order = require("../models/order.js");
const Flower = require("../models/flower.js");

const razorpay = new Razorpay({
    key_id: process.env.RAZORPAY_KEY_ID,
    key_secret: process.env.RAZORPAY_KEY_SECRET,
});

// Create Razorpay order from cart
module.exports.createOrder = async (req, res) => {
    const cart = req.session.cart || [];

    if (!cart.length) {
        req.flash("error", "Your cart is empty");
        return res.redirect("/cart");
    }

    // Recalculate total from DB prices (never trust client-side prices)
    const flowerIds = cart.map((item) => item.flowerId);
    const flowers = await Flower.find({ _id: { $in: flowerIds } });

    let totalAmount = 0;
    const items = [];

    for (const cartItem of cart) {
        const flower = flowers.find((f) => f._id.toString() === cartItem.flowerId);
        if (!flower) continue;
        const qty = cartItem.quantity || 1;
        totalAmount += flower.price * qty;
        items.push({
            flowerId: flower._id,
            name: flower.name,
            price: flower.price,
            quantity: qty,
            imageUrl: flower.image.url,
        });
    }

    if (!items.length) {
        req.flash("error", "No valid items in cart");
        return res.redirect("/cart");
    }

    // Amount in paise (Razorpay requires smallest currency unit)
    const amountInPaise = Math.round(totalAmount * 100);

    const razorpayOrder = await razorpay.orders.create({
        amount: amountInPaise,
        currency: "INR",
        receipt: `receipt_${Date.now()}`,
        notes: {
            userId: req.user ? req.user._id.toString() : "guest",
        },
    });

    // Save order record in DB with status "created"
    const newOrder = new Order({
        razorpayOrderId: razorpayOrder.id,
        user: req.user ? req.user._id : null,
        guestSessionId: !req.user ? req.sessionID : null,
        items,
        totalAmount,
        currency: "INR",
        status: "created",
    });
    await newOrder.save();

    res.render("payment.ejs", {
        razorpayOrder,
        razorpayKeyId: process.env.RAZORPAY_KEY_ID,
        totalAmount,
        items,
        currUser: req.user || null,
    });
};

// Verify payment and update order
module.exports.verifyPayment = async (req, res) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    // Find and update the order
    const order = await Order.findOne({ razorpayOrderId: razorpay_order_id });
    if (!order) {
        req.flash("error", "Order not found");
        return res.redirect("/cart");
    }

    order.razorpayPaymentId = razorpay_payment_id;
    order.razorpaySignature = razorpay_signature;
    order.status = "paid";
    order.paymentVerifiedAt = new Date();
    await order.save();

    // Clear the cart after successful payment
    req.session.cart = [];

    req.flash("success", "Payment successful! Your order has been placed.");
    res.redirect("/orders");
};

// Show user's orders
module.exports.myOrders = async (req, res) => {
    let orders;
    if (req.user) {
        orders = await Order.find({ user: req.user._id, status: "paid" })
            .sort({ createdAt: -1 })
            .limit(50);
    } else {
        orders = await Order.find({
            guestSessionId: req.sessionID,
            status: "paid",
        })
            .sort({ createdAt: -1 })
            .limit(20);
    }
    res.render("orders.ejs", { orders });
};

// Razorpay webhook handler
module.exports.webhookHandler = async (req, res) => {
    const event = req.body;

    if (event.event === "payment.captured") {
        const paymentId = event.payload.payment.entity.id;
        const orderId = event.payload.payment.entity.order_id;

        await Order.findOneAndUpdate(
            { razorpayOrderId: orderId },
            {
                razorpayPaymentId: paymentId,
                status: "paid",
                paymentVerifiedAt: new Date(),
            }
        );
    } else if (event.event === "payment.failed") {
        const orderId = event.payload.payment.entity.order_id;
        await Order.findOneAndUpdate(
            { razorpayOrderId: orderId },
            { status: "failed" }
        );
    }

    res.json({ received: true });
};

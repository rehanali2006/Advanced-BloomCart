const Flower = require("./models/flower");
const wrapAsync = require("./utils/wrapAsync.js");
const Review = require("./models/review");
const crypto = require("crypto");

module.exports.isLoggedIn = (req, res, next) => {
    if (!req.isAuthenticated()) {
        if (req.params.id) {
            req.session.redirectUrl = `/home/${req.params.id}/show`;
        } else {
            req.session.redirectUrl = req.originalUrl;
        }
        req.flash("error", "Please login first");
        return res.redirect("/login");
    }
    next();
};

module.exports.saveRedirectURL = (req, res, next) => {
    if (req.session.redirectUrl) {
        res.locals.redirectUrl = req.session.redirectUrl;
    }
    next();
};

module.exports.isOwner = wrapAsync(async (req, res, next) => {
    let { id } = req.params;
    let flower = await Flower.findById(id);
    if (!flower) {
        req.flash("error", "Flower not found");
        return res.redirect("/home");
    }
    if (!flower.owner.equals(req.user._id)) {
        req.flash("error", "You dont have permission to edit");
        return res.redirect(`/home/${id}/show`);
    }
    next();
});

module.exports.isReviewOwner = async (req, res, next) => {
    let { id, reviewId } = req.params;
    const review = await Review.findById(reviewId);
    if (!review) {
        req.flash("error", "Review not found");
        return res.redirect(`/home/${id}/show`);
    }
    if (!review.owner.equals(req.user._id)) {
        req.flash("error", "You are not the owner of this review");
        return res.redirect(`/home/${id}/show`);
    }
    next();
};

// Razorpay webhook signature verification middleware
module.exports.verifyRazorpayWebhook = (req, res, next) => {
    const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;
    const signature = req.headers["x-razorpay-signature"];

    if (!signature || !webhookSecret) {
        return res.status(400).json({ error: "Missing signature or webhook secret" });
    }

    const expectedSignature = crypto
        .createHmac("sha256", webhookSecret)
        .update(JSON.stringify(req.body))
        .digest("hex");

    if (expectedSignature !== signature) {
        return res.status(400).json({ error: "Invalid webhook signature" });
    }

    next();
};

// Verify Razorpay payment signature for order verification
module.exports.verifyRazorpayPayment = (req, res, next) => {
    const { razorpay_order_id, razorpay_payment_id, razorpay_signature } = req.body;

    if (!razorpay_order_id || !razorpay_payment_id || !razorpay_signature) {
        req.flash("error", "Payment details missing");
        return res.redirect("/cart");
    }

    const body = razorpay_order_id + "|" + razorpay_payment_id;
    const expectedSignature = crypto
        .createHmac("sha256", process.env.RAZORPAY_KEY_SECRET)
        .update(body)
        .digest("hex");

    if (expectedSignature !== razorpay_signature) {
        req.flash("error", "Payment verification failed. Please contact support.");
        return res.redirect("/cart");
    }

    next();
};

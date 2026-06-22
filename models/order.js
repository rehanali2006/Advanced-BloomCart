const mongoose = require("mongoose");
const Schema = mongoose.Schema;

const orderItemSchema = new Schema({
    flowerId: {
        type: Schema.Types.ObjectId,
        ref: "Flower",
        required: true,
    },
    name: { type: String, required: true },
    price: { type: Number, required: true },
    quantity: { type: Number, required: true, min: 1 },
    imageUrl: { type: String },
});

const orderSchema = new Schema(
    {
        razorpayOrderId: {
            type: String,
            required: true,
            unique: true,
            index: true,
        },
        razorpayPaymentId: {
            type: String,
            default: null,
        },
        razorpaySignature: {
            type: String,
            default: null,
        },
        user: {
            type: Schema.Types.ObjectId,
            ref: "User",
            default: null, // null = guest order
        },
        guestSessionId: {
            type: String,
            default: null,
        },
        items: [orderItemSchema],
        totalAmount: {
            type: Number,
            required: true,
        },
        currency: {
            type: String,
            default: "INR",
        },
        status: {
            type: String,
            enum: ["created", "paid", "failed", "refunded"],
            default: "created",
        },
        paymentVerifiedAt: {
            type: Date,
            default: null,
        },
    },
    { timestamps: true }
);

// Index for fast status queries
orderSchema.index({ status: 1, createdAt: -1 });

const Order = mongoose.model("Order", orderSchema);
module.exports = Order;

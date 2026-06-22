const Flower = require("../models/flower.js");

// Initialize cart in session if missing
const getCart = (req) => {
    if (!req.session.cart) req.session.cart = [];
    return req.session.cart;
};

// View cart page
module.exports.viewCart = async (req, res) => {
    const cart = getCart(req);

    if (!cart.length) {
        return res.render("cart.ejs", { cartItems: [], total: 0 });
    }

    const flowerIds = cart.map((item) => item.flowerId);
    const flowers = await Flower.find({ _id: { $in: flowerIds } });

    let total = 0;
    const cartItems = cart
        .map((item) => {
            const flower = flowers.find((f) => f._id.toString() === item.flowerId);
            if (!flower) return null;
            const subtotal = flower.price * item.quantity;
            total += subtotal;
            return { flower, quantity: item.quantity, subtotal };
        })
        .filter(Boolean);

    res.render("cart.ejs", { cartItems, total });
};

// Add item to cart
module.exports.addToCart = async (req, res) => {
    const { flowerId } = req.params;

    const flower = await Flower.findById(flowerId);
    if (!flower) {
        req.flash("error", "Flower not found");
        return res.redirect("/home");
    }

    const cart = getCart(req);
    const existing = cart.find((item) => item.flowerId === flowerId);

    if (existing) {
        existing.quantity += 1;
    } else {
        cart.push({ flowerId, quantity: 1 });
    }

    req.session.cart = cart;
    req.flash("success", `${flower.name} added to cart`);
    res.redirect("back");
};

// Remove one item (decrease quantity) from cart
module.exports.removeFromCart = async (req, res) => {
    const { flowerId } = req.params;
    const cart = getCart(req);

    const idx = cart.findIndex((item) => item.flowerId === flowerId);
    if (idx !== -1) {
        if (cart[idx].quantity > 1) {
            cart[idx].quantity -= 1;
        } else {
            cart.splice(idx, 1);
        }
    }

    req.session.cart = cart;
    res.redirect("/cart");
};

// Delete item entirely from cart
module.exports.deleteFromCart = async (req, res) => {
    const { flowerId } = req.params;
    const cart = getCart(req);
    req.session.cart = cart.filter((item) => item.flowerId !== flowerId);
    req.flash("success", "Item removed from cart");
    res.redirect("/cart");
};

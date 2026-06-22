const Flower = require("../models/flower.js");
const Review = require("../models/review.js");
const ExpressError = require("../utils/ExpressError.js");
const { flowerSchema, reviewSchema } = require("../schema.js");
const { getCache, setCache, deleteCache } = require("../redis.js");

const HOME_CACHE_KEY = "home:flowers:page";
const FLOWERS_PER_PAGE = 9;

module.exports.index = async (req, res) => {
    const page = parseInt(req.query.page) || 1;
    const cacheKey = `${HOME_CACHE_KEY}:${page}`;

    // Try cache first
    const cached = await getCache(cacheKey);
    if (cached) {
        return res.render("home.ejs", cached);
    }

    const totalFlowers = await Flower.countDocuments({});
    const totalPages = Math.ceil(totalFlowers / FLOWERS_PER_PAGE);
    const skip = (page - 1) * FLOWERS_PER_PAGE;

    const allFlowers = await Flower.find({})
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(FLOWERS_PER_PAGE);

    const data = { allFlowers, page, totalPages, totalFlowers };
    await setCache(cacheKey, data, 300); // cache 5 minutes

    res.render("home.ejs", data);
};

module.exports.showListing = async (req, res) => {
    const { id } = req.params;
    const flower = await Flower.findById(id)
        .populate({ path: "reviews", populate: { path: "owner" } })
        .populate("owner");

    if (!flower) {
        req.flash("error", "Flower not found");
        return res.redirect("/home");
    }

    res.render("show.ejs", { flower });
};

module.exports.newReview = async (req, res) => {
    if (!req.user) {
        req.flash("error", "You must login to add a review");
        return res.redirect("/login");
    }
    const { error } = reviewSchema.validate(req.body);
    if (error) throw new ExpressError(400, error.details[0].message);

    const { id } = req.params;
    const flower = await Flower.findById(id);
    if (!flower) {
        req.flash("error", "Flower not found");
        return res.redirect("/home");
    }
    const newReview = new Review(req.body.reviews);
    newReview.owner = req.user._id;
    flower.reviews.push(newReview);
    await newReview.save();
    await flower.save();
    req.flash("success", "New review created");
    res.redirect(`/home/${id}/show`);
};

module.exports.deleteReview = async (req, res) => {
    let { id, reviewId } = req.params;
    await Flower.findByIdAndUpdate(id, { $pull: { reviews: reviewId } });
    await Review.findByIdAndDelete(reviewId);
    req.flash("error", "review deleted");
    res.redirect(`/home/${id}/show`);
};

module.exports.editRoute = async (req, res) => {
    let { id } = req.params;
    let currflower = await Flower.findById(id);
    if (!currflower) {
        req.flash("error", "The flower you are looking for does not exist");
        return res.redirect("/home");
    }
    res.render("edit.ejs", { currflower });
};

module.exports.validateEditRoute = async (req, res) => {
    const { id } = req.params;
    const { error } = flowerSchema.validate(req.body);
    if (error) {
        req.flash("error", error.details[0].message);
        return res.redirect("back");
    }

    const flower = await Flower.findById(id);
    if (!flower) {
        req.flash("error", "Flower not found");
        return res.redirect("/home");
    }

    flower.name = req.body.name;
    flower.price = req.body.price;
    flower.type = req.body.type;

    if (req.file) {
        flower.image.url = req.file.path;
        flower.image.filename = req.file.filename;
    }

    await flower.save();

    // Invalidate ALL cached pages when a flower is edited
    for (let i = 1; i <= 20; i++) {
        await deleteCache(`${HOME_CACHE_KEY}:${i}`);
    }

    req.flash("success", "Listing edited successfully");
    res.redirect(`/home/${id}/show`);
};

module.exports.newListing = async (req, res) => {
    let url = req.file.path;
    let filename = req.file.filename;
    const { error, value } = flowerSchema.validate(req.body);
    if (error) throw new ExpressError(400, error.details[0].message);

    const newListing = new Flower(value);
    newListing.image.url = url;
    newListing.image.filename = filename;
    newListing.owner = req.user._id;
    await newListing.save();

    // Invalidate ALL cached pages when a new flower is added
    for (let i = 1; i <= 20; i++) {
        await deleteCache(`${HOME_CACHE_KEY}:${i}`);
    }

    req.flash("success", "new listing created");
    res.redirect("/home");
};

module.exports.deleteFlowerRoute = async (req, res) => {
    let { id } = req.params;
    await Flower.findByIdAndDelete(id);

    // Invalidate ALL cached pages when a flower is deleted
    for (let i = 1; i <= 20; i++) {
        await deleteCache(`${HOME_CACHE_KEY}:${i}`);
    }

    req.flash("error", "Flower deleted");
    res.redirect("/home");
};

module.exports.createNewListing = (req, res) => {
    res.render("newListing.ejs");
};

module.exports.getNewListing = (req, res) => {
    res.render("newListing.ejs");
};

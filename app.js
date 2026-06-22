if (process.env.NODE_ENV != "production") {
    require("dotenv").config();
}

const express = require("express");
const app = express();
const port = process.env.PORT || 8080;
const mongoose = require("mongoose");
const path = require("path");
const rateLimit = require("express-rate-limit");
const helmet = require("helmet");

app.set("view engine", "ejs");
app.use(express.static(path.join(__dirname, "public")));
app.use(express.urlencoded({ extended: true }));
app.use(express.json()); // for Razorpay webhook JSON body
app.set("views", path.join(__dirname, "/views"));

const methodOverride = require("method-override");
app.use(methodOverride("_method"));

const session = require("express-session");
const MongoStore = require("connect-mongo");
const flash = require("connect-flash");
const passport = require("passport");
const LocalStrategy = require("passport-local").Strategy;
const User = require("./models/user.js");
const { connectRedis } = require("./redis.js");

const mongoUrl = process.env.ATLAS_DB_URL;

const store = MongoStore.create({
    mongoUrl: process.env.ATLAS_DB_URL,
    touchAfter: 24 * 3600,
});

store.on("error", (err) => {
    console.log("error in mongo session store", err);
});

const sessionOptions = {
    store,
    secret: process.env.SECRET || "fallbacksecret",
    resave: false,
    saveUninitialized: false,
    cookie: {
        maxAge: 7 * 24 * 60 * 60 * 1000,
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
    },
};

app.use(session(sessionOptions));
app.use(flash());
app.use(passport.initialize());
app.use(passport.session());

passport.use(new LocalStrategy(User.authenticate()));
passport.serializeUser(User.serializeUser());
passport.deserializeUser(User.deserializeUser());

// ─── Security Middleware ───────────────────────────────────────────────────────
app.use(
    helmet({
        contentSecurityPolicy: {
            directives: {
                defaultSrc: ["'self'"],
                scriptSrc: [
                    "'self'",
                    "https://cdn.jsdelivr.net",
                    "https://checkout.razorpay.com",
                    "'unsafe-inline'",
                ],
                styleSrc: [
                    "'self'",
                    "https://cdn.jsdelivr.net",
                    "'unsafe-inline'",
                ],
                imgSrc: ["'self'", "data:", "https://res.cloudinary.com", "https://lh3.googleusercontent.com"],
                connectSrc: ["'self'", "https://api.razorpay.com"],
                frameSrc: ["https://api.razorpay.com"],
            },
        },
    })
);

// ─── Rate Limiting ─────────────────────────────────────────────────────────────
// General limiter for all routes
const generalLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 200,
    message: "Too many requests from this IP, please try again after 15 minutes.",
    standardHeaders: true,
    legacyHeaders: false,
});

// Stricter limiter for auth routes
const authLimiter = rateLimit({
    windowMs: 15 * 60 * 1000,
    max: 20,
    message: "Too many login attempts, please try again after 15 minutes.",
    standardHeaders: true,
    legacyHeaders: false,
});

// Payment limiter
const paymentLimiter = rateLimit({
    windowMs: 10 * 60 * 1000,
    max: 15,
    message: "Too many payment requests, please try again after 10 minutes.",
    standardHeaders: true,
    legacyHeaders: false,
});

app.use(generalLimiter);
app.use("/login", authLimiter);
app.use("/signup", authLimiter);
app.use("/orders/checkout", paymentLimiter);

// ─── Locals Middleware ─────────────────────────────────────────────────────────
app.use((req, res, next) => {
    res.locals.currUser = req.user;
    next();
});

app.use((req, res, next) => {
    res.locals.success = req.flash("success");
    res.locals.error = req.flash("error");
    next();
});

// Cart count available in all views
app.use((req, res, next) => {
    const cart = req.session.cart || [];
    res.locals.cartCount = cart.reduce((sum, item) => sum + item.quantity, 0);
    next();
});

// ─── Routes ───────────────────────────────────────────────────────────────────
const ExpressError = require("./utils/ExpressError.js");
const homerouter = require("./routes/home.js");
const userRouter = require("./routes/user.js");
const cartRouter = require("./routes/cart.js");
const paymentRouter = require("./routes/payment.js");

app.get("/", (req, res) => {
    res.redirect("/home");
});

app.use("/home", homerouter);
app.use("/", userRouter);
app.use("/cart", cartRouter);
app.use("/orders", paymentRouter);

app.use((req, res, next) => {
    next(new ExpressError(404, "page not found"));
});

app.use((err, req, res, next) => {
    let { status = 500, message = "something went wrong" } = err;
    res.status(status).render("error.ejs", { message, status });
});

// ─── DB + Redis Connect ────────────────────────────────────────────────────────
const startServer = async () => {
    try {
        await mongoose.connect(mongoUrl);
        console.log("DB connected");

        try {
            await connectRedis();
        } catch (redisErr) {
            console.warn("Redis connection failed (caching disabled):", redisErr.message);
        }

        app.listen(port, () => {
            console.log(`app listening to port ${port}`);
        });
    } catch (err) {
        console.error("Failed to connect to DB:", err);
        process.exit(1);
    }
};

startServer();

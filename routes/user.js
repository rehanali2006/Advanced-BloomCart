const express = require("express");
const router = express.Router();

const passport = require("passport");
const { saveRedirectURL } = require("../middleware.js");
const { signUp,showSignUpPage, getLoginPage, authenticateLogin, logout } = require("../controllers/user.js");

router.route("/signup")
.get(showSignUpPage)
.post(signUp);

router.route("/login")
.get( getLoginPage)
.post(
    saveRedirectURL,
    passport.authenticate("local", {
        failureRedirect: "/login",
        failureFlash: true,
    }),
    authenticateLogin
);



router.get("/logout", logout);


module.exports = router;
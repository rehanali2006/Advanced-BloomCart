const User = require("../models/user.js");

module.exports.showSignUpPage=(req, res) => {
    res.render("signup.ejs");
}

module.exports.signUp=async (req, res) => {
    try {
        const {username,email,password} = req.body;
        const newUser = new User({username,email});
        await User.register(newUser,password);

        req.flash("success", "Signup successful!");
        req.flash("error","Login now");
        res.redirect("/login");

    } catch (err) {
        req.flash("error", err.message);
        res.redirect("/signup");
    }
}
module.exports.getLoginPage=(req, res) => {
    res.render("login.ejs");
}

module.exports.authenticateLogin=async(req, res) => {
       
        req.flash("success", "Welcome back!");
        const redirectUrl = res.locals.redirectUrl || "/home";
        delete req.session.redirectUrl;
        res.redirect(redirectUrl);
        
}

module.exports.logout=(req, res, next) => {
    req.logout(function(err) {
        if (err) {
            return next(err);
        }
        req.flash("success", "You are logged out!");
        res.redirect("/home");
    });
}


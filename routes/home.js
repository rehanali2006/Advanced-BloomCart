const express=require("express");
const router=express.Router({mergeParams:true});
const wrapAsync=require("../utils/wrapAsync.js");
const {isLoggedIn}=require("../middleware.js");
const {isOwner,isReviewOwner,saveRedirectURL}=require("../middleware.js");
const { showListing,index,newReview,deleteReview,editRoute,validateEditRoute,getNewListing,newListing,deleteFlowerRoute }= require("../controllers/home.js");
const multer  = require('multer')
const {storage}=require("../cloudConfig.js");
const upload = multer({storage});

//now performing crud operations

router.get("/",wrapAsync(index))
router.get("/:id/show",wrapAsync(showListing))

router.post("/:id/show/review",isLoggedIn,wrapAsync(newReview))

router.delete("/:id/:reviewId",isLoggedIn,isReviewOwner,wrapAsync(deleteReview))

router.route("/edit/:id")
.get(isLoggedIn,isOwner,wrapAsync(editRoute))
.post(
  isLoggedIn,
  isOwner,
  upload.single("image"),   
  wrapAsync(validateEditRoute)
);


router.route("/newListing")
.get(isLoggedIn,getNewListing)
.post(isLoggedIn,upload.single('image'),wrapAsync(newListing));


router.delete("/:id",isLoggedIn,isOwner,wrapAsync(deleteFlowerRoute))

module.exports = router;

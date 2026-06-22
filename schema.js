const Joi = require("joi");

module.exports.flowerSchema = Joi.object({
  name: Joi.string().required(),
  price: Joi.number().required(),
  type: Joi.string().required()
}).unknown(true); 

module.exports.reviewSchema = Joi.object({
  reviews: Joi.object({
    name: Joi.string(),
    star: Joi.number().min(1).max(5).required(),
    comment: Joi.string().trim().min(1).required()
  }).required()
});

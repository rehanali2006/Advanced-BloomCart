const mongoose = require("mongoose");
const Flower = require("../models/flower.js");
const products = require("./initData.js");

const initdata = async () => {
  try {
    await mongoose.connect("mongodb://127.0.0.1:27017/flowers");
    console.log("Database connected");
    const newProducts=products.map((obj)=>({...obj,owner:'699ca0853163fa733b1d3850'}));
    await Flower.insertMany(newProducts);
    console.log("Data inserted successfully");

    await mongoose.connection.close();
  } catch (err) {
    console.error(err);
  }
};

initdata();

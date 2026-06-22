const mongoose = require("mongoose");
const Schema = mongoose.Schema;
const Review = require("./review");

const flowerSchema = new mongoose.Schema(
    {
        name: {
            type: String,
            required: true,
        },
        image: {
            url: String,
            filename: String,
        },
        type: {
            type: String,
            required: true,
        },
        price: {
            type: Number,
            required: true,
        },
        reviews: [
            {
                type: Schema.Types.ObjectId,
                ref: "Review",
            },
        ],
        owner: {
            type: Schema.Types.ObjectId,
            ref: "User",
        },
    },
    { timestamps: true }
);

// Index on type for faster filtering queries
flowerSchema.index({ type: 1 });

flowerSchema.post("findOneAndDelete", async (flower) => {
    if (flower) {
        await Review.deleteMany({ _id: { $in: flower.reviews } });
    }
});

const Flower = mongoose.model("Flower", flowerSchema);
module.exports = Flower;

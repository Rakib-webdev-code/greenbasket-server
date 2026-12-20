import mongoose, { type InferSchemaType } from "mongoose";

const { model, models, Schema } = mongoose;
const cartSchema = new Schema(
  {
    userId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    items: [
      {
        productId: {
          type: Schema.Types.ObjectId,
          ref: "Product",
          required: true,
        },
        quantity: {
          type: Number,
          required: true,
          min: 1,
          validate: Number.isInteger,
        },
      },
    ],
  },
  { timestamps: true },
);

export type CartDocument = InferSchemaType<typeof cartSchema>;
export const Cart =
  (models.Cart as mongoose.Model<CartDocument> | undefined) ??
  model<CartDocument>("Cart", cartSchema);

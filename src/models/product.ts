import mongoose, { type InferSchemaType } from "mongoose";

const { model, models, Schema } = mongoose;

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    description: { type: String, required: true, trim: true },
    image: { type: String, required: true },
    category: { type: Schema.Types.ObjectId, ref: "Category", required: true },
    storeId: { type: Schema.Types.ObjectId, ref: "Store", required: true },
    price: { type: Number, required: true, min: 0 },
    discountPrice: {
      type: Number,
      min: 0,
      validate: {
        validator: function (this: unknown, value?: number | null) {
          if (value == null) return true;
          // Document validation: `this` is the document and has a numeric price.
          // Update validation (updateOne/findOneAndUpdate): `this` is not the document,
          // so we cannot compare here. Update paths must check discountPrice < price
          // in the service layer (zod) before writing.
          const price = (this as { price?: unknown } | undefined)?.price;
          if (typeof price !== "number") return true;
          return value < price;
        },
        message: "Discount price must be lower than price",
      },
    },
    unit: { type: String, required: true, trim: true },
    stock: {
      type: Number,
      required: true,
      min: 0,
      validate: {
        validator: Number.isInteger,
        message: "Stock must be an integer",
      },
    },
    isActive: { type: Boolean, default: true, required: true },
  },
  { timestamps: true },
);

productSchema.index({ name: "text" });
productSchema.index({ category: 1 });
productSchema.index({ storeId: 1 });
productSchema.index({ price: 1 });
productSchema.index({ createdAt: -1 });

export type ProductDocument = InferSchemaType<typeof productSchema>;
export const Product =
  (models.Product as mongoose.Model<ProductDocument> | undefined) ??
  model<ProductDocument>("Product", productSchema);

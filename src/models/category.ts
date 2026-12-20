import mongoose, { type InferSchemaType } from "mongoose";

const { model, models, Schema } = mongoose;

const categorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    image: { type: String, default: "" },
  },
  { timestamps: true },
);

export type CategoryDocument = InferSchemaType<typeof categorySchema>;
export const Category =
  (models.Category as mongoose.Model<CategoryDocument> | undefined) ??
  model<CategoryDocument>("Category", categorySchema);

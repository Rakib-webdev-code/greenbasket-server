import mongoose, { type InferSchemaType } from "mongoose";

const { model, models, Schema } = mongoose;
const storeSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    managerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      unique: true,
    },
    address: { type: String, default: "" },
    description: { type: String, default: "" },
  },
  { timestamps: true },
);

export type StoreDocument = InferSchemaType<typeof storeSchema>;
export const Store =
  (models.Store as mongoose.Model<StoreDocument> | undefined) ??
  model<StoreDocument>("Store", storeSchema);

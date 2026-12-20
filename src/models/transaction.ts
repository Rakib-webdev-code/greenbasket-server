import mongoose, { type InferSchemaType } from "mongoose";

const { model, models, Schema } = mongoose;
const transactionSchema = new Schema(
  {
    tranId: { type: String, required: true, unique: true },
    customerId: {
      type: Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    orderIds: {
      type: [{ type: Schema.Types.ObjectId, ref: "Order" }],
      required: true,
    },
    orderNos: { type: [String], required: true },
    amount: { type: Number, required: true, min: 0 },
    method: { type: String, enum: ["cod", "sslcommerz"], required: true },
    status: {
      type: String,
      enum: ["paid", "unpaid", "failed", "cancelled"],
      required: true,
      default: "unpaid",
    },
    valId: { type: String },
    bankTranId: { type: String },
    paidAt: { type: Date },
    gatewayResponse: { type: String, maxlength: 2000 },
  },
  { timestamps: true },
);

export type TransactionDocument = InferSchemaType<typeof transactionSchema>;
export const Transaction =
  (models.Transaction as mongoose.Model<TransactionDocument> | undefined) ??
  model<TransactionDocument>("Transaction", transactionSchema);

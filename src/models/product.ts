import { model, models, Schema, type InferSchemaType } from 'mongoose';

const productSchema = new Schema({
  name: { type: String, required: true, trim: true },
  description: { type: String, required: true, trim: true },
  image: { type: String, required: true },
  category: { type: Schema.Types.ObjectId, ref: 'Category', required: true },
  storeId: { type: Schema.Types.ObjectId, ref: 'Store', required: true },
  price: { type: Number, required: true, min: 0 },
  discountPrice: { type: Number, min: 0, validate: { validator: function(this: { price?: number }, value?: number) { return value == null || value < (this.price ?? 0); }, message: 'Discount price must be lower than price' } },
  unit: { type: String, required: true, trim: true },
  stock: { type: Number, required: true, min: 0, validate: { validator: Number.isInteger, message: 'Stock must be an integer' } },
  isActive: { type: Boolean, default: true, required: true },
}, { timestamps: true });

productSchema.index({ name: 'text' });
productSchema.index({ category: 1 });
productSchema.index({ storeId: 1 });
productSchema.index({ price: 1 });
productSchema.index({ createdAt: -1 });

export type ProductDocument = InferSchemaType<typeof productSchema>;
export const Product = models.Product ?? model('Product', productSchema);

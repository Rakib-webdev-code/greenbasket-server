import mongoose from 'mongoose';

const { model, models, Schema } = mongoose;
const storeSchema = new Schema({
  name: { type: String, required: true, trim: true },
  managerId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
  address: { type: String, default: '' },
  description: { type: String, default: '' },
}, { timestamps: true });

export const Store = models.Store ?? model('Store', storeSchema);

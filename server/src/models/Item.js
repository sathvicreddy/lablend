import mongoose from 'mongoose';

const itemSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [80, 'Name must be 80 characters or fewer'],
    },
    total: {
      type: Number,
      required: [true, 'Quantity is required'],
      min: [1, 'Quantity must be at least 1'],
      validate: { validator: Number.isInteger, message: 'Quantity must be a whole number' },
    },
    // Kept on the item so "is one free?" and "take one" can be a single atomic update.
    onLoan: { type: Number, default: 0, min: 0 },
  },
  { timestamps: true },
);

// Strength 2 ignores case, so "Oscilloscope" and "oscilloscope" count as the same item.
itemSchema.index({ name: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

export default mongoose.model('Item', itemSchema);

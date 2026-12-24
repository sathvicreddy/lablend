import mongoose from 'mongoose';

// Due dates are plain YYYY-MM-DD strings: no time zone shifts, and they compare in date order.
export function today() {
  return new Date().toLocaleDateString('en-CA');
}

function isCalendarDate(value) {
  const date = new Date(value);
  return !Number.isNaN(date.getTime()) && date.toISOString().slice(0, 10) === value;
}

const loanSchema = new mongoose.Schema(
  {
    item: { type: mongoose.ObjectId, ref: 'Item', required: [true, 'Item is required'] },
    // Copied from the item so the history still reads correctly after the item is deleted.
    itemName: String,
    borrowerName: {
      type: String,
      required: [true, 'Borrower name is required'],
      trim: true,
      maxlength: [80, 'Borrower name must be 80 characters or fewer'],
    },
    borrowerEmail: {
      type: String,
      required: [true, 'Borrower email is required'],
      trim: true,
      maxlength: [254, 'Borrower email is too long'],
      match: [/^[^\s@]+@[^\s@]+\.[^\s@]+$/, 'Borrower email is not valid'],
    },
    dueDate: {
      type: String,
      required: [true, 'Due date is required'],
      validate: [
        { validator: isCalendarDate, message: 'Due date must be a real date (YYYY-MM-DD)' },
        { validator: (value) => value >= today(), message: 'Due date cannot be in the past' },
      ],
    },
    returnedAt: { type: Date, default: null },
  },
  { timestamps: true, toJSON: { virtuals: true } },
);

loanSchema.virtual('overdue').get(function () {
  return !this.returnedAt && this.dueDate < today();
});

export default mongoose.model('Loan', loanSchema);

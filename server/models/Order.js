const mongoose = require('mongoose');

const paymentDetailsSchema = new mongoose.Schema({
  amount: Number,
  sender: String,
  utr: { type: String, unique: true, sparse: true },
  txn_id: { type: String, index: true },
  raw_text: String,
  timestamp: Date
});

const orderSchema = new mongoose.Schema({
  order_id: { type: String, required: true, unique: true, index: true },
  merchant_id: { type: String, required: true, index: true },
  amount: { type: Number, required: true },
  currency: { type: String, default: 'INR' },
  customer_name: String,
  customer_email: String,
  note: String,
  status: { type: String, enum: ['PENDENT', 'PAID', 'FAILED', 'MANUAL_REVIEW'], required: true, default: 'PENDENT', index: true },
  payment_details: paymentDetailsSchema,
  verified_at: Date,
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

module.exports = mongoose.model('Order', orderSchema);

const mongoose = require('mongoose');

const virtualAccountSchema = new mongoose.Schema({
  merchant_id: { type: String, required: true, unique: true, index: true },
  balance: { type: Number, default: 0 },
  currency: { type: String, default: 'INR' },
  status: { type: String, enum: ['active', 'suspended'], default: 'active' },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

module.exports = mongoose.model('VirtualAccount', virtualAccountSchema);

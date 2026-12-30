const mongoose = require('mongoose');

const merchantSchema = new mongoose.Schema({
  merchant_id: { type: String, required: true, unique: true, index: true },
  name: { type: String, required: true },
  email: { type: String, required: true, unique: true },
  password_hash: { type: String, required: true },
  business_name: { type: String },
  upi_id: { type: String },
  qr_image_path: { type: String },
  api_key: { type: String, unique: true },
  is_onboarded: { type: Boolean, default: false },
  created_at: { type: Date, default: Date.now },
  updated_at: { type: Date }
}, { timestamps: { createdAt: 'created_at', updatedAt: 'updated_at' } });

module.exports = mongoose.model('Merchant', merchantSchema);

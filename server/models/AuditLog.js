const mongoose = require('mongoose');

const auditLogSchema = new mongoose.Schema({
  merchant_id: { type: String, index: true },
  action: { type: String, required: true },
  details: Object,
  ip_address: { type: String, required: true },
  status: { type: String, enum: ['success', 'failure', 'blocked', 'flagged'], index: true },
  created_at: { type: Date, default: Date.now, index: { expires: '1y' } }
}, { timestamps: false });

module.exports = mongoose.model('AuditLog', auditLogSchema);

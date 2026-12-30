const mongoose = require('mongoose');

const ledgerTransactionSchema = new mongoose.Schema({
  account_id: { type: mongoose.Schema.Types.ObjectId, required: true, index: true },
  merchant_id: { type: String, required: true, index: true },
  type: { type: String, enum: ['credit', 'debit'], required: true },
  amount: { type: Number, required: true },
  reference_id: { type: String, required: true, index: true },
  description: String,
  status: { type: String, enum: ['completed', 'failed', 'reversed'], default: 'completed' },
  created_at: { type: Date, default: Date.now }
});

module.exports = mongoose.model('LedgerTransaction', ledgerTransactionSchema);

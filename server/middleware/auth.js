const jwt = require('jsonwebtoken');
const bcrypt = require('bcryptjs');
const Merchant = require('../models/Merchant');
const AuditLog = require('../models/AuditLog');

// Middleware: Verify Master Key for Admin/Super Admin access
exports.verifyMasterKey = (req, res, next) => {
  const masterKey = req.headers['x-master-key'] || req.body.master_key || req.query.master_key;

  if (!masterKey || masterKey !== process.env.MASTER_KEY) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid or missing Master Key' });
  }

  req.isMasterAdmin = true;
  next();
};

// Middleware: Verify Merchant API Key
exports.verifyMerchantKey = async (req, res, next) => {
  const apiKey = req.headers['x-api-key'] || req.query.api_key;

  if (!apiKey) {
    return res.status(401).json({ success: false, error: 'Unauthorized: API Key required' });
  }

  try {
    const merchant = await Merchant.findOne({ api_key: apiKey });
    if (!merchant) {
      return res.status(401).json({ success: false, error: 'Unauthorized: Invalid API Key' });
    }
    req.merchant = merchant;
    next();
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
};

// Generate JWT for admin session
exports.generateAdminToken = (adminId) => {
  return jwt.sign({ adminId, type: 'admin' }, process.env.ADMIN_JWT_SECRET || 'admin_secret', { expiresIn: '24h' });
};

// Generate JWT for merchant session
exports.generateMerchantToken = (merchantId) => {
  return jwt.sign({ merchantId, type: 'merchant' }, process.env.ADMIN_JWT_SECRET || 'admin_secret', { expiresIn: '24h' });
};

// Log audit event
exports.logAudit = async ({ merchantId, action, details, ipAddress, status }) => {
  try {
    await AuditLog.create({
      merchant_id: merchantId || null,
      action,
      details,
      ip_address: ipAddress,
      status: status || 'success'
    });
  } catch (err) {
    console.error('Audit log error:', err.message);
  }
};

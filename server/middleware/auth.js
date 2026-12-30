const Merchant = require('../models/Merchant');
const AuditLog = require('../models/AuditLog');

// Middleware: Verify Master Key (this IS the merchant/admin password)
exports.verifyMasterKey = (req, res, next) => {
  const masterKey = req.headers['x-master-key'] || req.body.password || req.query.password;

  if (!masterKey || masterKey !== process.env.MASTER_KEY) {
    return res.status(401).json({ success: false, error: 'Unauthorized: Invalid Master Key / Password' });
  }

  req.isMasterAdmin = true;
  next();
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

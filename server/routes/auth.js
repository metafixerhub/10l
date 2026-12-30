const router = require('express').Router();
const { verifyMasterKey, logAudit } = require('../middleware/auth');

// POST /api/auth/login - Single password (Master Key) login
router.post('/login', async (req, res) => {
  try {
    const { password } = req.body;

    if (!password || password !== process.env.MASTER_KEY) {
      await logAudit({
        action: 'login_failed',
        details: {},
        ipAddress: req.ip,
        status: 'failure'
      });
      return res.status(401).json({ success: false, error: 'Invalid password' });
    }

    await logAudit({
      action: 'admin_login',
      details: {},
      ipAddress: req.ip,
      status: 'success'
    });

    res.json({
      success: true,
      message: 'Access granted',
      data: { isAdmin: true }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/auth/verify - Verify if session is valid
router.get('/verify', verifyMasterKey, (req, res) => {
  res.json({ success: true, message: 'Authenticated', data: { isAdmin: true } });
});

module.exports = router;

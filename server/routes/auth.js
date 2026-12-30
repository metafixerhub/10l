const express = require('express');
const router = express.Router();
const bcrypt = require('bcryptjs');
const Merchant = require('../models/Merchant');
const VirtualAccount = require('../models/VirtualAccount');
const { verifyMasterKey, generateMerchantToken, logAudit } = require('../middleware/auth');

const crypto = require('crypto');

// POST /api/auth/register
router.post('/register', async (req, res) => {
  try {
    const { name, email, password, business_name, upi_id } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ success: false, error: 'Name, email, and password are required' });
    }

    const existing = await Merchant.findOne({ email });
    if (existing) {
      return res.status(400).json({ success: false, error: 'Email already registered' });
    }

    const password_hash = await bcrypt.hash(password, 10);
    const merchant_id = `merch_${crypto.randomBytes(8).toString('hex')}`;
    const api_key = `pk_${crypto.randomBytes(16).toString('hex')}`;

    const merchant = await Merchant.create({
      merchant_id,
      name,
      email,
      password_hash,
      business_name,
      upi_id,
      api_key,
      is_onboarded: false
    });

    // Create virtual account
    await VirtualAccount.create({
      merchant_id,
      balance: 0,
      currency: 'INR',
      status: 'active'
    });

    const token = generateMerchantToken(merchant_id);

    await logAudit({
      merchantId: merchant_id,
      action: 'merchant_registered',
      details: { email, name },
      ipAddress: req.ip,
      status: 'success'
    });

    res.status(201).json({
      success: true,
      data: {
        merchant_id,
        email,
        api_key,
        token
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/auth/login
router.post('/login', async (req, res) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({ success: false, error: 'Email and password required' });
    }

    const merchant = await Merchant.findOne({ email });
    if (!merchant) {
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const valid = await bcrypt.compare(password, merchant.password_hash);
    if (!valid) {
      await logAudit({
        merchantId: merchant.merchant_id,
        action: 'login_failed',
        details: { email },
        ipAddress: req.ip,
        status: 'failure'
      });
      return res.status(401).json({ success: false, error: 'Invalid credentials' });
    }

    const token = generateMerchantToken(merchant.merchant_id);

    await logAudit({
      merchantId: merchant.merchant_id,
      action: 'merchant_login',
      details: { email },
      ipAddress: req.ip,
      status: 'success'
    });

    res.json({
      success: true,
      data: {
        merchant_id: merchant.merchant_id,
        name: merchant.name,
        email: merchant.email,
        api_key: merchant.api_key,
        token
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/auth/me
router.get('/me', async (req, res) => {
  try {
    const apiKey = req.headers['x-api-key'] || req.query.api_key;
    const merchant = await Merchant.findOne({ api_key: apiKey });
    if (!merchant) {
      return res.status(401).json({ success: false, error: 'Invalid API key' });
    }

    res.json({
      success: true,
      data: {
        merchant_id: merchant.merchant_id,
        name: merchant.name,
        email: merchant.email,
        business_name: merchant.business_name,
        upi_id: merchant.upi_id,
        is_onboarded: merchant.is_onboarded,
        created_at: merchant.created_at
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;

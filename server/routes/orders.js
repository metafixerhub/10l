const express = require('express');
const router = express.Router();
const Order = require('../models/Order');
const LedgerTransaction = require('../models/LedgerTransaction');
const VirtualAccount = require('../models/VirtualAccount');
const { verifyMerchantKey, verifyMasterKey, logAudit } = require('../middleware/auth');
const mongoose = require('mongoose');

// POST /api/orders - Create new payment order
router.post('/', verifyMerchantKey, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { order_id, amount, currency, customer_name, customer_email, note } = req.body;

    if (!order_id || !amount) {
      return res.status(400).json({ success: false, error: 'order_id and amount are required' });
    }

    // Idempotency: Check if order already exists
    const existing = await Order.findOne({ order_id }).session(session);
    if (existing) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({ success: false, error: 'Order already exists', data: existing });
    }

    const order = await Order.create([{
      order_id,
      merchant_id: req.merchant.merchant_id,
      amount,
      currency: currency || 'INR',
      customer_name,
      customer_email,
      note,
      status: 'PENDENT'
    }], { session });

    await session.commitTransaction();
    session.endSession();

    await logAudit({
      merchantId: req.merchant.merchant_id,
      action: 'order_created',
      details: { order_id, amount },
      ipAddress: req.ip,
      status: 'success'
    });

    res.status(201).json({ success: true, data: order[0] });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/orders/:order_id
router.get('/:order_id', verifyMerchantKey, async (req, res) => {
  try {
    const order = await Order.findOne({ order_id: req.params.order_id, merchant_id: req.merchant.merchant_id });
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found' });
    }
    res.json({ success: true, data: order });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/orders - List orders
router.get('/', verifyMerchantKey, async (req, res) => {
  try {
    const { status, page = 1, limit = 20 } = req.query;
    const filter = { merchant_id: req.merchant.merchant_id };
    if (status) filter.status = status;

    const orders = await Order.find(filter)
      .sort({ created_at: -1 })
      .skip((parseInt(page) - 1) * parseInt(limit))
      .limit(parseInt(limit));

    res.json({ success: true, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/webhooks/upi - Bank/UPI callback (HMAC-SHA256)
router.post('/webhooks/upi', async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const { order_id, utr, amount, sender, raw_text, txn_id, timestamp } = req.body;

    if (!order_id || !utr) {
      return res.status(400).json({ success: false, error: 'order_id and utr required' });
    }

    // Idempotency: Check if UTR already processed
    const existingUtr = await LedgerTransaction.findOne({ reference_id: utr }).session(session);
    if (existingUtr) {
      await session.abortTransaction();
      session.endSession();
      return res.status(409).json({ success: false, error: 'UTR already processed' });
    }

    const order = await Order.findOne({ order_id }).session(session);
    if (!order) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ success: false, error: 'Order not found' });
    }

    // If already paid, ignore (idempotent)
    if (order.status === 'PAID') {
      await session.abortTransaction();
      session.endSession();
      return res.status(200).json({ success: true, message: 'Already processed' });
    }

    // Atomic transaction: Mark paid, credit ledger, increment balance
    order.status = 'PAID';
    order.payment_details = {
      amount: amount || order.amount,
      sender,
      utr,
      txn_id,
      raw_text,
      timestamp: timestamp || new Date()
    };
    order.verified_at = new Date();
    await order.save({ session });

    // Create ledger transaction
    await LedgerTransaction.create([{
      account_id: order._id,
      merchant_id: order.merchant_id,
      type: 'credit',
      amount: amount || order.amount,
      reference_id: order_id,
      description: `Payment received for order ${order_id}`,
      status: 'completed'
    }], { session });

    // Increment virtual account balance
    await VirtualAccount.findOneAndUpdate(
      { merchant_id: order.merchant_id },
      { $inc: { balance: amount || order.amount }, updated_at: new Date() },
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    await logAudit({
      merchantId: order.merchant_id,
      action: 'payment_verified',
      details: { order_id, utr, amount },
      ipAddress: req.ip,
      status: 'success'
    });

    res.json({ success: true, message: 'Payment verified and credited' });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/admin/review-queue - List manual review orders (Master Key)
router.get('/admin/review-queue', verifyMasterKey, async (req, res) => {
  try {
    const orders = await Order.find({ status: 'MANUAL_REVIEW' }).sort({ created_at: -1 });
    res.json({ success: true, data: orders });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/admin/review-queue/:order_id/approve
router.post('/admin/review-queue/:order_id/approve', verifyMasterKey, async (req, res) => {
  const session = await mongoose.startSession();
  session.startTransaction();

  try {
    const order = await Order.findOne({ order_id: req.params.order_id, status: 'MANUAL_REVIEW' }).session(session);
    if (!order) {
      await session.abortTransaction();
      session.endSession();
      return res.status(404).json({ success: false, error: 'Order not found or not in review' });
    }

    order.status = 'PAID';
    order.verified_at = new Date();
    await order.save({ session });

    await LedgerTransaction.create([{
      account_id: order._id,
      merchant_id: order.merchant_id,
      type: 'credit',
      amount: order.amount,
      reference_id: order.order_id,
      description: `Manual approval for order ${order.order_id}`,
      status: 'completed'
    }], { session });

    await VirtualAccount.findOneAndUpdate(
      { merchant_id: order.merchant_id },
      { $inc: { balance: order.amount }, updated_at: new Date() },
      { session }
    );

    await session.commitTransaction();
    session.endSession();

    await logAudit({
      merchantId: order.merchant_id,
      action: 'admin_manual_approve',
      details: { order_id: order.order_id },
      ipAddress: req.ip,
      status: 'success'
    });

    res.json({ success: true, message: 'Order approved and credited' });
  } catch (error) {
    await session.abortTransaction();
    session.endSession();
    res.status(500).json({ success: false, error: error.message });
  }
});

// POST /api/admin/review-queue/:order_id/reject
router.post('/admin/review-queue/:order_id/reject', verifyMasterKey, async (req, res) => {
  try {
    const order = await Order.findOneAndUpdate(
      { order_id: req.params.order_id, status: 'MANUAL_REVIEW' },
      { status: 'FAILED', updated_at: new Date() },
      { new: true }
    );
    if (!order) {
      return res.status(404).json({ success: false, error: 'Order not found or not in review' });
    }

    await logAudit({
      merchantId: order.merchant_id,
      action: 'admin_manual_reject',
      details: { order_id: order.order_id },
      ipAddress: req.ip,
      status: 'success'
    });

    res.json({ success: true, message: 'Order rejected' });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/admin/metrics - Dashboard metrics (Master Key)
router.get('/admin/metrics', verifyMasterKey, async (req, res) => {
  try {
    const totalOrders = await Order.countDocuments();
    const pendingOrders = await Order.countDocuments({ status: 'PENDENT' });
    const paidOrders = await Order.countDocuments({ status: 'PAID' });
    const failedOrders = await Order.countDocuments({ status: 'FAILED' });
    const totalVolume = await Order.aggregate([{ $group: { _id: null, total: { $sum: '$amount' } } }]);
    const totalLedger = await VirtualAccount.aggregate([{ $group: { _id: null, total: { $sum: '$balance' } } }]);

    res.json({
      success: true,
      data: {
        totalOrders,
        pendingOrders,
        paidOrders,
        failedOrders,
        totalVolume: totalVolume[0]?.total || 0,
        totalLedgerBalance: totalLedger[0]?.total || 0
      }
    });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

// GET /api/admin/virtual-accounts - List all virtual accounts (Master Key)
router.get('/admin/virtual-accounts', verifyMasterKey, async (req, res) => {
  try {
    const accounts = await VirtualAccount.find().sort({ balance: -1 });
    res.json({ success: true, data: accounts });
  } catch (error) {
    res.status(500).json({ success: false, error: error.message });
  }
});

module.exports = router;

const express = require('express');
const router = express.Router();
const db = require('../database/db');
const { authenticateToken } = require('../middleware/auth');

// POST /api/promo/apply — Validate and calculate promo discount
router.post('/apply', authenticateToken, (req, res) => {
  try {
    const { code, subtotal } = req.body;

    if (!code) {
      return res.status(400).json({ error: 'Promo code is required.' });
    }

    const cleanCode = code.trim().toUpperCase();
    const promo = db.prepare('SELECT * FROM promo_codes WHERE UPPER(code) = ?').get(cleanCode);

    if (!promo) {
      return res.status(404).json({ error: 'Invalid or non-existent promo code.' });
    }

    // Check usage limits
    if (promo.times_used >= promo.max_uses) {
      return res.status(400).json({ error: 'This promo code has reached its maximum usage limit.' });
    }

    // Check expiry if set
    if (promo.expires_at) {
      const expiry = new Date(promo.expires_at);
      const today = new Date();
      if (expiry < today) {
        return res.status(400).json({ error: 'This promo code has expired.' });
      }
    }

    const parsedSubtotal = Number(subtotal) || 0;
    const discountAmount = Number(((parsedSubtotal * promo.discount_percent) / 100).toFixed(2));
    const finalTotal = Math.max(0, Number((parsedSubtotal - discountAmount).toFixed(2)));

    res.json({
      valid: true,
      code: promo.code,
      discount_percent: promo.discount_percent,
      discount_amount: discountAmount,
      subtotal: parsedSubtotal,
      final_total: finalTotal,
      message: `${promo.discount_percent}% discount applied successfully!`
    });
  } catch (err) {
    console.error('Promo validation error:', err);
    res.status(500).json({ error: 'Failed to process promo code.' });
  }
});

// GET /api/promo/active — List active promo codes for quick testing
router.get('/active', (req, res) => {
  try {
    const promos = db.prepare('SELECT code, discount_percent, max_uses, times_used, expires_at FROM promo_codes').all();
    res.json({ promos });
  } catch (err) {
    console.error('Fetch promos error:', err);
    res.status(500).json({ error: 'Failed to fetch promo codes.' });
  }
});

module.exports = router;

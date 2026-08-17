const express = require('express');
const router = express.Router();
const db = require('../database/db');
const { authenticateToken } = require('../middleware/auth');

// POST /api/bookings — Create a multi-service bundled booking
// ✅ PATCHED: Server-Side Price Calculation & Positive Quantity Validation
router.post('/', authenticateToken, (req, res) => {
  try {
    const { place, start_date, end_date, promo_code, items } = req.body;

    if (!place || !start_date || !end_date) {
      return res.status(400).json({ error: 'Place, start date, and end date are required.' });
    }

    if (new Date(end_date) < new Date(start_date)) {
      return res.status(400).json({ error: 'End date cannot be earlier than start date.' });
    }

    if (!items || !Array.isArray(items) || items.length === 0) {
      return res.status(400).json({ error: 'A booking must contain at least one service item.' });
    }

    // 🔒 Security Patch: Always recalculate prices server-side from database inventory
    let serverCalculatedTotal = 0;
    const processedItems = [];

    for (const item of items) {
      const listing = db.prepare('SELECT * FROM service_listings WHERE id = ?').get(item.service_listing_id);
      if (!listing) {
        return res.status(400).json({ error: `Service listing ID ${item.service_listing_id} not found.` });
      }

      // 🔒 Security Patch: Enforce strictly positive integer quantities
      const qty = parseInt(item.quantity, 10);
      if (isNaN(qty) || qty < 1 || qty > 50) {
        return res.status(400).json({ error: 'Quantity must be a valid positive integer between 1 and 50.' });
      }

      // Authoritative server-side price lookup
      const authoritativePrice = Number(listing.price);
      serverCalculatedTotal += authoritativePrice * qty;

      processedItems.push({
        service_listing_id: listing.id,
        service_name: listing.name,
        service_type: listing.type,
        timing: item.timing || 'Standard Schedule',
        quantity: qty,
        item_price: authoritativePrice
      });
    }

    // Handle promo code discount server-side
    let discountAmount = 0;
    if (promo_code) {
      const promo = db.prepare('SELECT * FROM promo_codes WHERE UPPER(code) = ?').get(promo_code.trim().toUpperCase());
      if (promo && promo.times_used < promo.max_uses) {
        discountAmount = (serverCalculatedTotal * promo.discount_percent) / 100;
        db.prepare('UPDATE promo_codes SET times_used = times_used + 1 WHERE id = ?').run(promo.id);
      }
    }

    const finalTotal = Math.max(0, Number((serverCalculatedTotal - discountAmount).toFixed(2)));

    const insertBookingTx = db.transaction(() => {
      // 1. Insert into bookings
      const bookingResult = db.prepare(`
        INSERT INTO bookings (user_id, place, start_date, end_date, total_price, promo_code, status)
        VALUES (?, ?, ?, ?, ?, ?, 'confirmed')
      `).run(req.user.id, place, start_date, end_date, finalTotal, promo_code || null);

      const bookingId = bookingResult.lastInsertRowid;

      // 2. Insert booking items & reduce available units
      const itemStmt = db.prepare(`
        INSERT INTO booking_items (booking_id, service_listing_id, timing, quantity, item_price)
        VALUES (?, ?, ?, ?, ?)
      `);

      const updateUnitsStmt = db.prepare(`
        UPDATE service_listings 
        SET available_units = available_units - ?
        WHERE id = ?
      `);

      for (const pItem of processedItems) {
        itemStmt.run(bookingId, pItem.service_listing_id, pItem.timing, pItem.quantity, pItem.item_price);
        updateUnitsStmt.run(pItem.quantity, pItem.service_listing_id);
      }

      return bookingId;
    });

    const newBookingId = insertBookingTx();

    // Fetch created booking with full details
    const createdBooking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(newBookingId);
    const createdItems = db.prepare(`
      SELECT 
        bi.*, 
        s.name as service_name, 
        s.type as service_type, 
        s.place as service_place,
        s.image_url
      FROM booking_items bi
      JOIN service_listings s ON bi.service_listing_id = s.id
      WHERE bi.booking_id = ?
    `).all(newBookingId);

    res.status(201).json({
      message: 'Booking confirmed successfully!',
      booking: {
        ...createdBooking,
        items: createdItems
      }
    });
  } catch (err) {
    console.error('Create booking error:', err);
    res.status(500).json({ error: 'Failed to complete booking transaction.' });
  }
});

// GET /api/bookings/my — List current user's multi-service bookings
router.get('/my', authenticateToken, (req, res) => {
  try {
    const userBookings = db.prepare(`
      SELECT * FROM bookings 
      WHERE user_id = ? 
      ORDER BY id DESC
    `).all(req.user.id);

    const fullBookings = userBookings.map(booking => {
      const items = db.prepare(`
        SELECT 
          bi.*, 
          s.name as service_name, 
          s.type as service_type, 
          s.place as service_place,
          s.image_url
        FROM booking_items bi
        JOIN service_listings s ON bi.service_listing_id = s.id
        WHERE bi.booking_id = ?
      `).all(booking.id);

      return {
        ...booking,
        items
      };
    });

    res.json({
      count: fullBookings.length,
      bookings: fullBookings
    });
  } catch (err) {
    console.error('Fetch my bookings error:', err);
    res.status(500).json({ error: 'Failed to retrieve your bookings.' });
  }
});

// GET /api/bookings/:id — View a specific booking (with its items)
// ✅ PATCHED: Enforce IDOR Ownership Validation
router.get('/:id', authenticateToken, (req, res) => {
  try {
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    // 🔒 Security Patch: Verify caller is owner or admin
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied: You do not have permission to view this booking.' });
    }

    const items = db.prepare(`
      SELECT 
        bi.*, 
        s.name as service_name, 
        s.type as service_type, 
        s.place as service_place,
        s.image_url,
        s.description
      FROM booking_items bi
      JOIN service_listings s ON bi.service_listing_id = s.id
      WHERE bi.booking_id = ?
    `).all(booking.id);

    const user = db.prepare('SELECT id, name, email FROM users WHERE id = ?').get(booking.user_id);

    res.json({
      booking: {
        ...booking,
        user,
        items
      }
    });
  } catch (err) {
    console.error('Fetch single booking error:', err);
    res.status(500).json({ error: 'Failed to fetch booking details.' });
  }
});

// PUT /api/bookings/:id — Modify a booking (dates, place, status)
// ✅ PATCHED: Enforce IDOR Ownership Check
router.put('/:id', authenticateToken, (req, res) => {
  try {
    const { start_date, end_date, place, status } = req.body;
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    // 🔒 Security Patch: Verify caller is owner or admin
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied: You do not have permission to modify this booking.' });
    }

    const updates = [];
    const params = [];

    if (start_date) {
      updates.push('start_date = ?');
      params.push(start_date);
    }
    if (end_date) {
      updates.push('end_date = ?');
      params.push(end_date);
    }
    if (place) {
      updates.push('place = ?');
      params.push(place);
    }
    if (status) {
      updates.push('status = ?');
      params.push(status);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No fields to update provided.' });
    }

    params.push(req.params.id);
    db.prepare(`UPDATE bookings SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    const updated = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
    const items = db.prepare(`
      SELECT bi.*, s.name as service_name, s.type as service_type 
      FROM booking_items bi 
      JOIN service_listings s ON bi.service_listing_id = s.id 
      WHERE bi.booking_id = ?
    `).all(req.params.id);

    res.json({
      message: 'Booking updated successfully.',
      booking: { ...updated, items }
    });
  } catch (err) {
    console.error('Update booking error:', err);
    res.status(500).json({ error: 'Failed to update booking.' });
  }
});

// DELETE /api/bookings/:id — Cancel a booking
// ✅ PATCHED: Enforce IDOR Ownership Check
router.delete('/:id', authenticateToken, (req, res) => {
  try {
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);

    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }

    // 🔒 Security Patch: Verify caller is owner or admin
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied: You do not have permission to cancel this booking.' });
    }

    if (booking.status === 'cancelled') {
      return res.status(400).json({ error: 'Booking is already cancelled.' });
    }

    // Cancel booking and restore available units
    const cancelTx = db.transaction(() => {
      db.prepare("UPDATE bookings SET status = 'cancelled' WHERE id = ?").run(req.params.id);

      const items = db.prepare('SELECT service_listing_id, quantity FROM booking_items WHERE booking_id = ?').all(req.params.id);
      const restoreStmt = db.prepare('UPDATE service_listings SET available_units = available_units + ? WHERE id = ?');

      for (const item of items) {
        restoreStmt.run(item.quantity, item.service_listing_id);
      }
    });

    cancelTx();

    res.json({
      message: 'Booking cancelled successfully. Units have been restored to inventory.',
      bookingId: req.params.id,
      status: 'cancelled'
    });
  } catch (err) {
    console.error('Cancel booking error:', err);
    res.status(500).json({ error: 'Failed to cancel booking.' });
  }
});

// PUT /api/bookings/:id/items/:itemId — Modify an individual booking item
// ✅ PATCHED: Enforce IDOR Check across both booking and item
router.put('/:id/items/:itemId', authenticateToken, (req, res) => {
  try {
    const { timing, quantity } = req.body;

    // 🔒 Security Patch: Verify item belongs to booking and booking belongs to user
    const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
    if (!booking) {
      return res.status(404).json({ error: 'Booking not found.' });
    }
    if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
      return res.status(403).json({ error: 'Access denied: You do not own this booking.' });
    }

    const item = db.prepare('SELECT * FROM booking_items WHERE id = ? AND booking_id = ?').get(req.params.itemId, req.params.id);
    if (!item) {
      return res.status(404).json({ error: 'Booking item not found for this booking.' });
    }

    const updates = [];
    const params = [];

    if (timing !== undefined) {
      updates.push('timing = ?');
      params.push(timing);
    }
    if (quantity !== undefined) {
      const q = parseInt(quantity, 10);
      if (isNaN(q) || q < 1) {
        return res.status(400).json({ error: 'Quantity must be at least 1.' });
      }
      updates.push('quantity = ?');
      params.push(q);
    }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No update parameters provided.' });
    }

    params.push(req.params.itemId);
    db.prepare(`UPDATE booking_items SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    const updatedItem = db.prepare(`
      SELECT bi.*, s.name as service_name, s.type as service_type 
      FROM booking_items bi 
      JOIN service_listings s ON bi.service_listing_id = s.id 
      WHERE bi.id = ?
    `).get(req.params.itemId);

    res.json({
      message: 'Booking item updated.',
      item: updatedItem
    });
  } catch (err) {
    console.error('Update booking item error:', err);
    res.status(500).json({ error: 'Failed to update booking item.' });
  }
});

module.exports = router;

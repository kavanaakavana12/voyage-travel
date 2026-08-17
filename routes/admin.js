const express = require('express');
const router = express.Router();
const db = require('../database/db');
const { authenticateToken, requireAdmin } = require('../middleware/auth');

// Apply auth & admin check to all admin routes
router.use(authenticateToken);
router.use(requireAdmin);

// GET /api/admin/stats — Dashboard summary metrics
router.get('/stats', (req, res) => {
  try {
    const totalBookings = db.prepare('SELECT COUNT(*) as count FROM bookings').get().count;
    const activeBookings = db.prepare("SELECT COUNT(*) as count FROM bookings WHERE status = 'confirmed'").get().count;
    const totalRevenue = db.prepare("SELECT COALESCE(SUM(total_price), 0) as revenue FROM bookings WHERE status = 'confirmed'").get().revenue;
    const totalUsers = db.prepare("SELECT COUNT(*) as count FROM users WHERE role = 'user'").get().count;
    const totalServices = db.prepare('SELECT COUNT(*) as count FROM service_listings').get().count;

    res.json({
      totalBookings,
      activeBookings,
      totalRevenue: Number(totalRevenue.toFixed(2)),
      totalUsers,
      totalServices
    });
  } catch (err) {
    console.error('Admin stats error:', err);
    res.status(500).json({ error: 'Failed to fetch admin stats.' });
  }
});

// GET /api/admin/bookings — View all bookings across all users
router.get('/bookings', (req, res) => {
  try {
    const allBookings = db.prepare(`
      SELECT 
        b.*,
        u.name as user_name,
        u.email as user_email
      FROM bookings b
      JOIN users u ON b.user_id = u.id
      ORDER BY b.id DESC
    `).all();

    const fullBookings = allBookings.map(b => {
      const items = db.prepare(`
        SELECT 
          bi.*,
          s.name as service_name,
          s.type as service_type,
          s.place as service_place
        FROM booking_items bi
        JOIN service_listings s ON bi.service_listing_id = s.id
        WHERE bi.booking_id = ?
      `).all(b.id);

      return {
        ...b,
        items
      };
    });

    res.json({
      count: fullBookings.length,
      bookings: fullBookings
    });
  } catch (err) {
    console.error('Admin fetch bookings error:', err);
    res.status(500).json({ error: 'Failed to retrieve all bookings.' });
  }
});

// GET /api/admin/services — View all service listings
router.get('/services', (req, res) => {
  try {
    const services = db.prepare(`
      SELECT 
        s.*,
        COALESCE(AVG(r.rating), 0) as avg_rating,
        COUNT(r.id) as review_count
      FROM service_listings s
      LEFT JOIN reviews r ON s.id = r.service_listing_id
      GROUP BY s.id
      ORDER BY s.id DESC
    `).all();

    res.json({
      count: services.length,
      services: services.map(s => ({
        ...s,
        avg_rating: Number(s.avg_rating.toFixed(1)),
        review_count: Number(s.review_count)
      }))
    });
  } catch (err) {
    console.error('Admin fetch services error:', err);
    res.status(500).json({ error: 'Failed to retrieve services.' });
  }
});

// POST /api/admin/services — Create new service listing
router.post('/services', (req, res) => {
  try {
    const { type, name, place, description, price, available_units, image_url } = req.body;

    if (!type || !name || !place || price === undefined) {
      return res.status(400).json({ error: 'Type, name, place, and price are required.' });
    }

    const validTypes = ['bus', 'car', 'cab', 'hotel', 'van'];
    if (!validTypes.includes(type.toLowerCase())) {
      return res.status(400).json({ error: `Invalid type. Must be one of: ${validTypes.join(', ')}` });
    }

    const defaultImage = image_url || 'https://images.unsplash.com/photo-1488646953014-85cb44e25828?auto=format&fit=crop&w=1000&q=80';

    const result = db.prepare(`
      INSERT INTO service_listings (type, name, place, description, price, available_units, image_url)
      VALUES (?, ?, ?, ?, ?, ?, ?)
    `).run(
      type.toLowerCase(),
      name.trim(),
      place.trim(),
      description || '',
      Number(price),
      parseInt(available_units, 10) || 10,
      defaultImage
    );

    const newListing = db.prepare('SELECT * FROM service_listings WHERE id = ?').get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Service listing created successfully.',
      service: newListing
    });
  } catch (err) {
    console.error('Admin create service error:', err);
    res.status(500).json({ error: 'Failed to create service listing.' });
  }
});

// PUT /api/admin/services/:id — Edit pricing, availability, details
router.put('/services/:id', (req, res) => {
  try {
    const { name, place, description, price, available_units, image_url, type } = req.body;
    const service = db.prepare('SELECT * FROM service_listings WHERE id = ?').get(req.params.id);

    if (!service) {
      return res.status(404).json({ error: 'Service listing not found.' });
    }

    const updates = [];
    const params = [];

    if (name) { updates.push('name = ?'); params.push(name.trim()); }
    if (place) { updates.push('place = ?'); params.push(place.trim()); }
    if (description !== undefined) { updates.push('description = ?'); params.push(description); }
    if (price !== undefined) { updates.push('price = ?'); params.push(Number(price)); }
    if (available_units !== undefined) { updates.push('available_units = ?'); params.push(parseInt(available_units, 10)); }
    if (image_url) { updates.push('image_url = ?'); params.push(image_url); }
    if (type) { updates.push('type = ?'); params.push(type.toLowerCase()); }

    if (updates.length === 0) {
      return res.status(400).json({ error: 'No update parameters provided.' });
    }

    params.push(req.params.id);
    db.prepare(`UPDATE service_listings SET ${updates.join(', ')} WHERE id = ?`).run(...params);

    const updated = db.prepare('SELECT * FROM service_listings WHERE id = ?').get(req.params.id);

    res.json({
      message: 'Service listing updated successfully.',
      service: updated
    });
  } catch (err) {
    console.error('Admin update service error:', err);
    res.status(500).json({ error: 'Failed to update service listing.' });
  }
});

// DELETE /api/admin/services/:id — Delete a service listing
router.delete('/services/:id', (req, res) => {
  try {
    const service = db.prepare('SELECT id FROM service_listings WHERE id = ?').get(req.params.id);
    if (!service) {
      return res.status(404).json({ error: 'Service listing not found.' });
    }

    db.prepare('DELETE FROM service_listings WHERE id = ?').run(req.params.id);

    res.json({
      message: 'Service listing deleted successfully.',
      id: req.params.id
    });
  } catch (err) {
    console.error('Admin delete service error:', err);
    res.status(500).json({ error: 'Failed to delete service listing.' });
  }
});

module.exports = router;

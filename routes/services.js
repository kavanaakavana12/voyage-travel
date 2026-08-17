const express = require('express');
const router = express.Router();
const db = require('../database/db');
const { authenticateToken, optionalAuth } = require('../middleware/auth');

// GET /api/services — Search and filter service listings
router.get('/', (req, res) => {
  try {
    const { place, type, min_price, max_price, search } = req.query;

    let query = `
      SELECT 
        s.*,
        COALESCE(AVG(r.rating), 0) as avg_rating,
        COUNT(r.id) as review_count
      FROM service_listings s
      LEFT JOIN reviews r ON s.id = r.service_listing_id
      WHERE 1=1
    `;
    const params = [];

    if (place && place.trim() !== '' && place.toLowerCase() !== 'all') {
      query += ` AND LOWER(s.place) LIKE ?`;
      params.push(`%${place.trim().toLowerCase()}%`);
    }

    if (type && type.trim() !== '' && type.toLowerCase() !== 'all') {
      query += ` AND s.type = ?`;
      params.push(type.trim().toLowerCase());
    }

    if (min_price) {
      query += ` AND s.price >= ?`;
      params.push(Number(min_price));
    }

    if (max_price) {
      query += ` AND s.price <= ?`;
      params.push(Number(max_price));
    }

    if (search && search.trim() !== '') {
      query += ` AND (LOWER(s.name) LIKE ? OR LOWER(s.description) LIKE ? OR LOWER(s.place) LIKE ?)`;
      const term = `%${search.trim().toLowerCase()}%`;
      params.push(term, term, term);
    }

    query += ` GROUP BY s.id ORDER BY s.id DESC`;

    const listings = db.prepare(query).all(...params);

    // Format numbers
    const formatted = listings.map(item => ({
      ...item,
      avg_rating: Number(item.avg_rating.toFixed(1)),
      review_count: Number(item.review_count)
    }));

    res.json({
      count: formatted.length,
      services: formatted
    });
  } catch (err) {
    console.error('Fetch services error:', err);
    res.status(500).json({ error: 'Failed to retrieve service listings.' });
  }
});

// GET /api/services/:id — View single service listing
router.get('/:id', (req, res) => {
  try {
    const service = db.prepare(`
      SELECT 
        s.*,
        COALESCE(AVG(r.rating), 0) as avg_rating,
        COUNT(r.id) as review_count
      FROM service_listings s
      LEFT JOIN reviews r ON s.id = r.service_listing_id
      WHERE s.id = ?
      GROUP BY s.id
    `).get(req.params.id);

    if (!service) {
      return res.status(404).json({ error: 'Service listing not found.' });
    }

    const reviews = db.prepare(`
      SELECT 
        r.id, r.comment, r.rating, r.created_at,
        u.id as user_id, u.name as user_name, u.profile_image_url
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.service_listing_id = ?
      ORDER BY r.created_at DESC
    `).all(req.params.id);

    res.json({
      service: {
        ...service,
        avg_rating: Number(service.avg_rating.toFixed(1)),
        review_count: Number(service.review_count)
      },
      reviews
    });
  } catch (err) {
    console.error('Fetch service detail error:', err);
    res.status(500).json({ error: 'Failed to retrieve service details.' });
  }
});

// GET /api/services/:id/reviews — List reviews
router.get('/:id/reviews', (req, res) => {
  try {
    const reviews = db.prepare(`
      SELECT 
        r.id, r.comment, r.rating, r.created_at,
        u.id as user_id, u.name as user_name, u.profile_image_url
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.service_listing_id = ?
      ORDER BY r.created_at DESC
    `).all(req.params.id);

    res.json({ reviews });
  } catch (err) {
    console.error('Fetch reviews error:', err);
    res.status(500).json({ error: 'Failed to retrieve reviews.' });
  }
});

// POST /api/services/:id/reviews — Submit review
router.post('/:id/reviews', authenticateToken, (req, res) => {
  try {
    const { comment, rating } = req.body;
    const serviceListingId = req.params.id;

    if (!comment || !rating) {
      return res.status(400).json({ error: 'Comment and star rating (1-5) are required.' });
    }

    const numericRating = Math.max(1, Math.min(5, parseInt(rating, 10) || 5));

    const listing = db.prepare('SELECT id FROM service_listings WHERE id = ?').get(serviceListingId);
    if (!listing) {
      return res.status(404).json({ error: 'Service listing does not exist.' });
    }

    // 🔒 Security Patch: Sanitize user comment text to prevent Stored XSS
    const sanitizedComment = String(comment)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#039;');

    const result = db.prepare(`
      INSERT INTO reviews (user_id, service_listing_id, comment, rating)
      VALUES (?, ?, ?, ?)
    `).run(req.user.id, serviceListingId, sanitizedComment, numericRating);

    const newReview = db.prepare(`
      SELECT 
        r.id, r.comment, r.rating, r.created_at,
        u.id as user_id, u.name as user_name, u.profile_image_url
      FROM reviews r
      JOIN users u ON r.user_id = u.id
      WHERE r.id = ?
    `).get(result.lastInsertRowid);

    res.status(201).json({
      message: 'Review posted successfully.',
      review: newReview
    });
  } catch (err) {
    console.error('Submit review error:', err);
    res.status(500).json({ error: 'Failed to submit review.' });
  }
});

module.exports = router;

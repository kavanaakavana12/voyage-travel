const express = require('express');
const router = express.Router();
const path = require('path');
const upload = require('../middleware/upload');
const { authenticateToken, requireAdmin } = require('../middleware/auth');
const db = require('../database/db');

// POST /api/upload/profile-image — Upload user profile picture
router.post('/profile-image', authenticateToken, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    const imageUrl = `/uploads/${req.file.filename}`;

    // Update user's profile image in database
    db.prepare('UPDATE users SET profile_image_url = ? WHERE id = ?').run(imageUrl, req.user.id);

    res.json({
      message: 'Profile image uploaded successfully.',
      imageUrl
    });
  } catch (err) {
    console.error('Profile image upload error:', err);
    res.status(500).json({ error: 'Failed to upload profile image.' });
  }
});

// POST /api/upload/service-image — Upload service listing image (Admin)
router.post('/service-image', authenticateToken, upload.single('image'), (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No image file uploaded.' });
    }

    const imageUrl = `/uploads/${req.file.filename}`;

    res.json({
      message: 'Service image uploaded successfully.',
      imageUrl
    });
  } catch (err) {
    console.error('Service image upload error:', err);
    res.status(500).json({ error: 'Failed to upload service image.' });
  }
});

module.exports = router;

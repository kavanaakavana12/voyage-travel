const express = require('express');
const path = require('path');
const cors = require('cors');
const fs = require('fs');

const db = require('./database/db');
const seedDatabase = require('./database/seed');

// Initialize Express App
const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Ensure uploads folder exists
const uploadsDir = path.join(__dirname, 'public', 'uploads');
if (!fs.existsSync(uploadsDir)) {
  fs.mkdirSync(uploadsDir, { recursive: true });
}

// Serve static frontend assets
app.use(express.static(path.join(__dirname, 'public')));
app.use('/uploads', express.static(uploadsDir));

// API Routes
app.use('/api', require('./routes/auth'));
app.use('/api/services', require('./routes/services'));
app.use('/api/bookings', require('./routes/bookings'));
app.use('/api/promo', require('./routes/promo'));
app.use('/api/upload', require('./routes/upload'));
app.use('/api/admin', require('./routes/admin'));

// Health & System Info endpoint
app.get('/api/health', (req, res) => {
  res.json({
    status: 'online',
    service: 'Travel Agency Booking System',
    timestamp: new Date().toISOString()
  });
});

// Fallback error handler
app.use((err, req, res, next) => {
  console.error('Server error:', err);
  res.status(500).json({ error: err.message || 'Internal Server Error' });
});

// Boot Database & Start Server
async function startServer() {
  try {
    await db.init();
    await seedDatabase();

    const os = require('os');
    const networkInterfaces = os.networkInterfaces();
    let localIp = 'localhost';
    for (const name of Object.keys(networkInterfaces)) {
      for (const net of networkInterfaces[name]) {
        if (net.family === 'IPv4' && !net.internal) {
          localIp = net.address;
          break;
        }
      }
    }

    const server = app.listen(PORT, '0.0.0.0', () => {
      console.log(`====================================================`);
      console.log(`🚀 Voyage Travel Booking System is LIVE!`);
      console.log(`🏠 Local URL:        http://localhost:${PORT}`);
      console.log(`📱 LAN / Network URL: http://${localIp}:${PORT}`);
      console.log(`📊 Admin Portal:     http://localhost:${PORT}/admin.html`);
      console.log(`🌐 Public Tunnel:    Run "npx localtunnel --port ${PORT}"`);
      console.log(`====================================================`);
    });

    return server;
  } catch (err) {
    console.error('Fatal Server Boot Error:', err);
    process.exit(1);
  }
}

if (require.main === module) {
  startServer();
}

module.exports = { app, startServer };

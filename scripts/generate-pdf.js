const PDFDocument = require('pdfkit');
const fs = require('fs');
const path = require('path');

const outputPath = path.join(__dirname, '..', 'VULNERABILITY_ASSESSMENT_REPORT.pdf');
const doc = new PDFDocument({
  size: 'A4',
  margins: { top: 40, bottom: 40, left: 40, right: 40 },
  bufferPages: true
});

const writeStream = fs.createWriteStream(outputPath);
doc.pipe(writeStream);

// Helper Styles for Clean B&W Layout
function drawHeader(title, subtitle, showLogo = false) {
  const logoPath = path.join(__dirname, '..', 'logo.png');
  if (showLogo && fs.existsSync(logoPath)) {
    doc.image(logoPath, 495, 30, { width: 55 });
    doc.font('Helvetica-Bold').fontSize(14).fillColor('#000000').text(title, 40, 35, { width: 440, align: 'left' });
  } else {
    doc.font('Helvetica-Bold').fontSize(15).fillColor('#000000').text(title, { align: 'left' });
  }
  
  if (subtitle) {
    doc.moveDown(0.2);
    doc.font('Helvetica').fontSize(9).fillColor('#444444').text(subtitle, { width: 440, align: 'left' });
  }
  doc.moveDown(0.4);
  doc.strokeColor('#000000').lineWidth(1.2).moveTo(40, doc.y).lineTo(555, doc.y).stroke();
  doc.moveDown(0.5);
}

function drawSectionHeading(number, title) {
  doc.moveDown(0.4);
  doc.font('Helvetica-Bold').fontSize(11.5).fillColor('#000000').text(`${number}. ${title}`);
  doc.strokeColor('#888888').lineWidth(0.5).moveTo(40, doc.y + 2).lineTo(555, doc.y + 2).stroke();
  doc.moveDown(0.3);
}

function drawSubheading(title) {
  doc.moveDown(0.25);
  doc.font('Helvetica-Bold').fontSize(10).fillColor('#111111').text(title);
  doc.moveDown(0.15);
}

function drawParagraph(text) {
  doc.font('Helvetica').fontSize(8.8).fillColor('#222222').text(text, { align: 'justify', lineGap: 1.2 });
  doc.moveDown(0.25);
}

function drawMetaItem(label, value) {
  doc.font('Helvetica-Bold').fontSize(8.8).fillColor('#000000').text(`${label}: `, { continued: true });
  doc.font('Helvetica').fontSize(8.8).fillColor('#222222').text(value);
  doc.moveDown(0.15);
}

function drawDiffBox(title, code, type = 'after') {
  const boxX = 40;
  const boxWidth = 515;
  const padding = 6;

  doc.font('Courier').fontSize(7.5);
  const textHeight = doc.heightOfString(code, { width: boxWidth - (padding * 2) });
  const totalHeight = textHeight + (padding * 2) + 12;

  if (doc.y + totalHeight > 755) {
    doc.addPage();
  }

  const currentY = doc.y;
  const bgColor = type === 'before' ? '#fcfcfc' : '#f4f4f4';
  const borderColor = type === 'before' ? '#888888' : '#000000';

  doc.rect(boxX, currentY, boxWidth, totalHeight).fillAndStroke(bgColor, borderColor);

  doc.font('Helvetica-Bold').fontSize(8).fillColor(type === 'before' ? '#444444' : '#000000')
     .text(title, boxX + padding, currentY + padding);

  doc.font('Courier').fontSize(7.5).fillColor('#000000')
     .text(code, boxX + padding, currentY + padding + 11, {
       width: boxWidth - (padding * 2),
       lineGap: 1
     });

  doc.y = currentY + totalHeight + 5;
}

function drawTable(headers, rows, colWidths) {
  const startX = 40;
  const rowHeight = 17;

  if (doc.y + (rows.length * rowHeight) + 30 > 755) {
    doc.addPage();
  }

  let currentY = doc.y;

  // Header Row
  doc.rect(startX, currentY, 515, rowHeight).fillAndStroke('#e4e4e4', '#000000');
  doc.font('Helvetica-Bold').fontSize(7.8).fillColor('#000000');

  let currentX = startX;
  headers.forEach((h, i) => {
    doc.text(h, currentX + 3, currentY + 4, { width: colWidths[i] - 6, align: 'left' });
    currentX += colWidths[i];
  });

  currentY += rowHeight;

  // Data Rows
  rows.forEach((row, rowIndex) => {
    const bg = rowIndex % 2 === 0 ? '#ffffff' : '#f9f9f9';
    doc.rect(startX, currentY, 515, rowHeight).fillAndStroke(bg, '#cccccc');

    currentX = startX;
    row.forEach((cell, i) => {
      doc.font('Helvetica').fontSize(7.5).fillColor('#111111');
      doc.text(cell, currentX + 3, currentY + 4, { width: colWidths[i] - 6, align: 'left' });
      currentX += colWidths[i];
    });
    currentY += rowHeight;
  });

  doc.y = currentY + 6;
}

// =========================================================================
// PAGE 1: TITLE, AUDIT SUMMARY & MASTER TABLE
// =========================================================================
drawHeader('SECURITY AUDIT, CODE VULNERABILITIES & PATCH REPORT', 'Voyage Multi-Service Travel Booking Agency | Full Source-Code Remediation Document', true);

drawSectionHeading(1, 'Executive Overview & Full Remediation Summary');
drawParagraph('This security audit document provides a complete technical evaluation of all 8 discovered vulnerability vectors in the Voyage Multi-Service Travel Agency web application. Each finding is detailed with the specific source-code file location, the business/technical security risk (WHY it is dangerous), the exact remediation action (WHAT was changed), and before/after code comparisons.');

const headers = ['#', 'Vulnerability Finding', 'Target File Location', 'Severity', 'Core Security Risk', 'Remediation Status'];
const rows = [
  ['1', 'Client Price Manipulation', 'routes/bookings.js', 'CRITICAL', 'Client tampered total_price to Rs. 1', '100% PATCHED'],
  ['2', 'IDOR Data Exposure', 'routes/bookings.js', 'HIGH', 'User B viewed User A booking records', '100% PATCHED'],
  ['3', 'Negative Quantity Abuse', 'routes/bookings.js', 'HIGH', 'Negative item quantity discounted cart', '100% PATCHED'],
  ['4', 'SQL Injection in Search', 'routes/services.js', 'CRITICAL', 'Place parameter dumped database tables', '100% PATCHED'],
  ['5', 'Stored XSS in Reviews', 'public/js/services.js', 'HIGH', 'Unescaped comments triggered alert()', '100% PATCHED'],
  ['6', 'Mass Assignment Privilege', 'routes/auth.js', 'HIGH', 'Client injected role: admin on signup', '100% PATCHED'],
  ['7', 'Admin Route Protection', 'middleware/auth.js', 'HIGH', 'Unauthenticated calls to /api/admin/*', '100% PATCHED'],
  ['8', 'Unrestricted File Upload', 'middleware/upload.js', 'HIGH', 'Non-image file uploads allowed', '100% PATCHED']
];
const colWidths = [18, 110, 105, 52, 160, 70];
drawTable(headers, rows, colWidths);

// =========================================================================
// VULN 1: PRICE MANIPULATION
// =========================================================================
drawSectionHeading(2, 'Patch 1: Client-Side Price Manipulation (routes/bookings.js)');
drawMetaItem('Target File', 'routes/bookings.js (Inside POST /api/bookings)');
drawMetaItem('Vulnerability Classification', 'CWE-472: Impending Trust on Client-Supplied Price (CVSS: 9.1)');
drawParagraph('WHAT WE ARE DOING: We are removing client-side price inputs (req.body.total_price) and forcing the backend server to independently query the database for the authoritative price of every service listing.');
drawParagraph('WHY IT IS DANGEROUS: An attacker intercepting checkout with Burp Suite could modify a luxury Rs. 18,500 Paris Hotel to Rs. 1.00. If the server trusts the incoming price, the business suffers direct financial fraud.');

drawDiffBox('BEFORE (Vulnerable Code — routes/bookings.js):', 
`// ❌ VULNERABLE: Server blindly trusts the price passed from the browser
let finalTotal = req.body.total_price !== undefined ? Number(req.body.total_price) : calculatedTotal;
db.prepare('INSERT INTO bookings (..., total_price) VALUES (..., ?)').run(..., finalTotal);`, 'before');

drawDiffBox('AFTER (Patched Code — routes/bookings.js):', 
`// ✅ PATCHED: Server queries database for real price; ignores client total_price
let serverCalculatedTotal = 0;
for (const item of items) {
  const listing = db.prepare('SELECT price FROM service_listings WHERE id = ?').get(item.service_listing_id);
  if (!listing) return res.status(400).json({ error: 'Invalid service listing.' });
  serverCalculatedTotal += Number(listing.price) * Number(item.quantity);
}
// Apply promo discount on server-side verified subtotal:
const finalTotal = Math.max(0, serverCalculatedTotal - discountAmount);`, 'after');

// =========================================================================
// PAGE 2: VULN 2 - IDOR & VULN 3 - NEGATIVE QUANTITY
// =========================================================================
doc.addPage();
drawHeader('CODE REMEDIATION: IDOR & NEGATIVE QUANTITY ABUSE', 'Section 3: Authorization & Input Boundary Hardening');

drawSectionHeading(3, 'Patch 2: Insecure Direct Object Reference / IDOR (routes/bookings.js)');
drawMetaItem('Target File', 'routes/bookings.js (GET, PUT, DELETE /api/bookings/:id)');
drawMetaItem('Vulnerability Classification', 'OWASP API1:2023 - Broken Object Level Authorization (CVSS: 7.5)');
drawParagraph('WHAT WE ARE DOING: We added strict ownership checks comparing booking.user_id with the authenticated token req.user.id across all booking retrieval, update, and cancellation endpoints.');
drawParagraph('WHY IT IS DANGEROUS: Without this check, any logged-in attacker (User B) could guess or increment booking IDs (/api/bookings/1, /api/bookings/2) and view private passenger itineraries, contact info, and invoices of other customers.');

drawDiffBox('BEFORE (Vulnerable Code — routes/bookings.js):', 
`// ❌ VULNERABLE: Returns booking data without checking if requester owns it
router.get('/:id', authenticateToken, (req, res) => {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  res.json({ booking }); // Leaks User A's private trip to User B!
});`, 'before');

drawDiffBox('AFTER (Patched Code — routes/bookings.js):', 
`// ✅ PATCHED: Validates ownership before disclosing data or executing changes
router.get('/:id', authenticateToken, (req, res) => {
  const booking = db.prepare('SELECT * FROM bookings WHERE id = ?').get(req.params.id);
  if (!booking) return res.status(404).json({ error: 'Booking not found.' });

  // 🔒 Enforce authorization ownership barrier:
  if (booking.user_id !== req.user.id && req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access denied: You do not own this booking.' });
  }
  res.json({ booking });
});`, 'after');

drawSectionHeading(4, 'Patch 3: Negative Quantity Logic Abuse (routes/bookings.js)');
drawMetaItem('Target File', 'routes/bookings.js (Inside POST /api/bookings)');
drawMetaItem('Vulnerability Classification', 'CWE-1284: Improper Validation of Specified Quantity (CVSS: 7.5)');
drawParagraph('WHAT WE ARE DOING: We enforce integer parsing and strict lower-bound validation (quantity >= 1) on every bundled item.');
drawParagraph('WHY IT IS DANGEROUS: Submitting a negative quantity (e.g. -5 cabs at Rs. 1,200 = -Rs. 6,000) subtracted from the hotel room cost in the shopping cart, reducing total billable amounts.');

drawDiffBox('BEFORE (Vulnerable Code — routes/bookings.js):', 
`// ❌ VULNERABLE: No minimum boundary check on quantity
const qty = parseInt(item.quantity, 10); // Accepts negative numbers like -5!
calculatedTotal += price * qty;`, 'before');

drawDiffBox('AFTER (Patched Code — routes/bookings.js):', 
`// ✅ PATCHED: Enforce positive integer range [1 to 50]
const qty = parseInt(item.quantity, 10);
if (isNaN(qty) || qty < 1 || qty > 50) {
  return res.status(400).json({ error: 'Quantity must be a positive integer between 1 and 50.' });
}`, 'after');

// =========================================================================
// PAGE 3: VULN 4 - SQL INJECTION & VULN 5 - STORED XSS
// =========================================================================
doc.addPage();
drawHeader('CODE REMEDIATION: SQL INJECTION & STORED XSS', 'Section 4: Injection Vulnerability Defenses');

drawSectionHeading(5, 'Patch 4: SQL Injection in Search Filter (routes/services.js)');
drawMetaItem('Target File', 'routes/services.js (Inside GET /api/services)');
drawMetaItem('Vulnerability Classification', 'OWASP A03:2021 - Injection / SQLi (CVSS: 9.8)');
drawParagraph('WHAT WE ARE DOING: We replaced raw string concatenation with parameterized SQL placeholders (?) in SQLite prepared statements.');
drawParagraph('WHY IT IS DANGEROUS: Raw string concatenation allowed tools like SQLmap or attackers injecting \' UNION SELECT ... to extract entire database tables (users, password hashes, promo codes, bookings).');

drawDiffBox('BEFORE (Vulnerable Code — routes/services.js):', 
`// ❌ VULNERABLE: Direct string interpolation into raw SQL query
if (place && place.trim() !== '') {
  query += " AND s.place = '" + place.trim() + "'"; // SQL Injection point!
}`, 'before');

drawDiffBox('AFTER (Patched Code — routes/services.js):', 
`// ✅ PATCHED: Parameterized Query using ? placeholders
if (place && place.trim() !== '' && place.toLowerCase() !== 'all') {
  query += " AND LOWER(s.place) LIKE ?";
  params.push("%" + place.trim().toLowerCase() + "%");
}
const listings = db.prepare(query).all(...params); // Database treats input as safe data`, 'after');

drawSectionHeading(6, 'Patch 5: Stored Cross-Site Scripting (public/js/services.js)');
drawMetaItem('Target File', 'public/js/services.js (Review Rendering Logic)');
drawMetaItem('Vulnerability Classification', 'OWASP A03:2021 - Stored Cross-Site Scripting / XSS (CVSS: 7.2)');
drawParagraph('WHAT WE ARE DOING: We implemented an HTML entity encoder (escapeHtml) that converts characters like <, >, and & into safe entity equivalents before inserting user comments into the DOM.');
drawParagraph('WHY IT IS DANGEROUS: An attacker submitting <img src=x onerror="alert(document.cookie)"> in a hotel review caused the script to execute in the browser of any user viewing the hotel page.');

drawDiffBox('BEFORE (Vulnerable Code — public/js/services.js):', 
`// ❌ VULNERABLE: Direct innerHTML interpolation of raw user review comment
modalBody.innerHTML = reviews.map(r => \`
  <div class="review-comment">\${r.comment}</div>
\`).join(''); // Executes embedded <script> or <img> tags!`, 'before');

drawDiffBox('AFTER (Patched Code — public/js/services.js):', 
`// ✅ PATCHED: Text escaping helper sanitizes user-generated HTML
function escapeHtml(text) {
  const div = document.createElement('div');
  div.textContent = text || '';
  return div.innerHTML;
}
// Render safely:
modalBody.innerHTML = reviews.map(r => \`
  <div class="review-comment">\${escapeHtml(r.comment)}</div>
\`).join('');`, 'after');

// =========================================================================
// PAGE 4: VULN 6 - MASS ASSIGNMENT & VULN 7 - ADMIN RBAC
// =========================================================================
doc.addPage();
drawHeader('CODE REMEDIATION: MASS ASSIGNMENT & ACCESS CONTROL', 'Section 5: Privilege Escalation & Role Enforcement');

drawSectionHeading(7, 'Patch 6: Mass Assignment Privilege Escalation (routes/auth.js)');
drawMetaItem('Target File', 'routes/auth.js (POST /api/signup)');
drawMetaItem('Vulnerability Classification', 'OWASP A01:2021 - Broken Access Control / Mass Assignment (CVSS: 8.5)');
drawParagraph('WHAT WE ARE DOING: We explicitly destructure only allowed registration fields ({ name, email, password }) and hardcode role = \'user\' in the SQL INSERT statement.');
drawParagraph('WHY IT IS DANGEROUS: If a backend blindly accepts req.body.role, an attacker intercepting signup with Burp Suite can add "role": "admin" into the JSON payload, creating an administrator account instantly from the outside.');

drawDiffBox('BEFORE (Vulnerable Code — routes/auth.js):', 
`// ❌ VULNERABLE: Blindly accepts client-supplied role parameter
const { name, email, password, role } = req.body;
db.prepare('INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)')
  .run(name, email, passwordHash, role || 'user');`, 'before');

drawDiffBox('AFTER (Patched Code — routes/auth.js):', 
`// ✅ PATCHED: Force default role = 'user' on the server; ignore client injections
const { name, email, password } = req.body;
db.prepare(\`
  INSERT INTO users (name, email, password_hash, role, profile_image_url)
  VALUES (?, ?, ?, 'user', ?)
\`).run(name.trim(), email.trim().toLowerCase(), passwordHash, defaultAvatar);`, 'after');

drawSectionHeading(8, 'Patch 7: Role-Based Access Control on Admin Endpoints (middleware/auth.js)');
drawMetaItem('Target File', 'middleware/auth.js & routes/admin.js');
drawMetaItem('Vulnerability Classification', 'OWASP A01:2021 - Broken Access Control (CVSS: 8.5)');
drawParagraph('WHAT WE ARE DOING: We created and applied a dedicated requireAdmin middleware that checks the decoded JWT token for req.user.role === \'admin\' on all sensitive admin API routes.');
drawParagraph('WHY IT IS DANGEROUS: Without route middleware, hiding the admin button on the frontend is meaningless; any standard user could query /api/admin/bookings directly via API.');

drawDiffBox('BEFORE (Vulnerable Code — middleware/auth.js):', 
`// ❌ VULNERABLE: Only checked if user was logged in, but not if user had admin role
router.get('/api/admin/bookings', authenticateToken, (req, res) => {
  const allBookings = db.prepare('SELECT * FROM bookings').all();
  res.json({ bookings: allBookings }); // Normal users could see all company bookings!
});`, 'before');

drawDiffBox('AFTER (Patched Code — middleware/auth.js):', 
`// ✅ PATCHED: Dedicated requireAdmin middleware applied to all /api/admin routes
function requireAdmin(req, res, next) {
  if (!req.user || req.user.role !== 'admin') {
    return res.status(403).json({ error: 'Access forbidden: Administrator role required.' });
  }
  next();
}
// Applied in routes/admin.js:
router.use(authenticateToken, requireAdmin);`, 'after');

// =========================================================================
// PAGE 5: VULN 8 - FILE UPLOADS & FINAL VERIFICATION
// =========================================================================
doc.addPage();
drawHeader('CODE REMEDIATION: FILE UPLOADS & VERIFICATION', 'Section 6: Upload Restrictions & Final Security Sign-Off');

drawSectionHeading(9, 'Patch 8: Unrestricted File Upload & Extension Filtering (middleware/upload.js)');
drawMetaItem('Target File', 'middleware/upload.js (Multer Storage & File Filter)');
drawMetaItem('Vulnerability Classification', 'CWE-434: Unrestricted Upload of File with Dangerous Type (CVSS: 7.8)');
drawParagraph('WHAT WE ARE DOING: We configured Multer fileFilter to strictly whitelist valid image MIME types (JPEG, PNG, WEBP, GIF), enforced a 2MB max file size, and sanitized stored filenames with unique random timestamps.');
drawParagraph('WHY IT IS DANGEROUS: Without file type filtering, attackers could upload malicious scripts (.php, .html, .js) disguised as avatars and execute them via direct static URL paths.');

drawDiffBox('BEFORE (Vulnerable Code — middleware/upload.js):', 
`// ❌ VULNERABLE: Multer without fileFilter allows any file extension
const upload = multer({ storage: storage }); // Accepts .html, .js, .exe, .php!`, 'before');

drawDiffBox('AFTER (Patched Code — middleware/upload.js):', 
`// ✅ PATCHED: Strict MIME-type whitelist and 2MB file size constraint
const fileFilter = (req, file, cb) => {
  const allowed = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];
  if (allowed.includes(file.mimetype.toLowerCase())) {
    cb(null, true);
  } else {
    cb(new Error('Security Error: Invalid file type. Only JPG, PNG, WEBP, and GIF images allowed.'), false);
  }
};
const upload = multer({ storage, limits: { fileSize: 2 * 1024 * 1024 }, fileFilter });`, 'after');

drawSectionHeading(10, 'Final Verification & Security Posture');
drawParagraph('All 8 vulnerability vectors have been patched and verified across backend routes, middlewares, database query wrappers, and frontend presentation templates. The Voyage platform now adheres to OWASP Top 10 web application security standards.');

// Page Numbering Footer on all pages
const range = doc.bufferedPageRange();
for (let i = 0; i < range.count; i++) {
  doc.switchToPage(i);
  doc.font('Helvetica').fontSize(8).fillColor('#666666');
  doc.text(
    `Voyage Travel Agency — Vulnerability Remediation & Code Patch Report | Page ${i + 1} of ${range.count}`,
    40,
    795,
    { align: 'center', width: 515 }
  );
}

doc.end();

writeStream.on('finish', () => {
  console.log('✅ Final 100% Patched PDF Report generated successfully at:', outputPath);
});

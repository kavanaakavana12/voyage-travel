const db = require('../database/db');

const email = process.argv[2];

if (!email) {
  console.log('\n❌ Usage: node scripts/promote-admin.js <user_email>');
  console.log('Example: node scripts/promote-admin.js traveler@example.com\n');
  process.exit(1);
}

async function promote() {
  await db.init();

  const user = db.prepare('SELECT id, name, email, role FROM users WHERE email = ?').get(email.trim().toLowerCase());

  if (!user) {
    console.log(`\n❌ User with email "${email}" was not found.`);
    console.log('Please register an account first on http://localhost:3000/login.html\n');
    process.exit(1);
  }

  db.prepare("UPDATE users SET role = 'admin' WHERE id = ?").run(user.id);

  console.log('\n======================================================');
  console.log(`🎉 SUCCESS: User "${user.name}" (${user.email}) is now an ADMIN!`);
  console.log('You can now log in and access the Admin Portal at:');
  console.log('👉 http://localhost:3000/admin.html');
  console.log('======================================================\n');
}

promote().catch(console.error);

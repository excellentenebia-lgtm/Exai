require('dotenv').config();
const mysql = require('mysql2/promise');
const bcrypt = require('bcryptjs');

(async () => {
  const [emailArg, password, ...nameParts] = process.argv.slice(2);
  const email = String(emailArg || '').trim().toLowerCase();
  const name = nameParts.join(' ').trim() || 'Exai Administrator';
  if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || !password || password.length < 12) {
    console.error('Usage: npm run admin:create -- admin@example.com "A-strong-password-12" "Admin Name"');
    console.error('Use a password of at least 12 characters.');
    process.exit(1);
  }
  const db = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    port: Number(process.env.DB_PORT || 3306),
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'exai'
  });
  try {
    const hash = await bcrypt.hash(password, 12);
    await db.execute(
      `INSERT INTO users (name,email,password_hash,role,status) VALUES (?,?,?,'admin','active')
       ON DUPLICATE KEY UPDATE name=VALUES(name), password_hash=VALUES(password_hash), role='admin', status='active'`,
      [name,email,hash]
    );
    console.log('Administrator account is ready for:', email);
  } finally { await db.end(); }
})().catch(error => { console.error('Could not create administrator:', error.message); process.exit(1); });
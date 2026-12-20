const router = require('express').Router();
const bcrypt = require('bcryptjs');
const { rateLimit } = require('express-rate-limit');
router.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 20, standardHeaders: true, legacyHeaders: false }));
const { requireAuth } = require('../middleware/auth');

router.post('/register', async (req, res, next) => {
  try {
    const name = String(req.body.name || '').trim();
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    if (name.length < 2 || name.length > 100) return res.status(400).json({ error: 'Enter a name between 2 and 100 characters.' });
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 190) return res.status(400).json({ error: 'Enter a valid email address.' });
    if (password.length < 8 || password.length > 72) return res.status(400).json({ error: 'Password must be at least 8 characters.' });
    const hash = await bcrypt.hash(password, 12);
    const role = email === String(process.env.INITIAL_ADMIN_EMAIL || '').trim().toLowerCase() ? 'admin' : 'user';
    const [result] = await req.app.locals.db.execute(
      'INSERT INTO users (name,email,password_hash,role) VALUES (?,?,?,?)', [name,email,hash,role]
    );
    req.session.userId = result.insertId;
    res.status(201).json({ user: { id: result.insertId, name, email, role } });
  } catch (error) {
    if (error.code === 'ER_DUP_ENTRY') return res.status(409).json({ error: 'An account with this email already exists.' });
    next(error);
  }
});

router.post('/login', async (req, res, next) => {
  try {
    const email = String(req.body.email || '').trim().toLowerCase();
    const password = String(req.body.password || '');
    const [rows] = await req.app.locals.db.execute(
      'SELECT id,name,email,password_hash,role,status FROM users WHERE email = ? LIMIT 1', [email]
    );
    if (!rows.length || !(await bcrypt.compare(password, rows[0].password_hash))) return res.status(401).json({ error: 'Email or password is incorrect.' });
    if (rows[0].status !== 'active') return res.status(403).json({ error: 'This account has been suspended.' });
    req.session.regenerate((err) => {
      if (err) return next(err);
      req.session.userId = rows[0].id;
      res.json({ user: { id: rows[0].id, name: rows[0].name, email: rows[0].email, role: rows[0].role } });
    });
  } catch (error) { next(error); }
});

router.post('/logout', (req, res) => req.session.destroy(() => {
  res.clearCookie('exai.sid');
  res.json({ success: true });
}));
router.get('/me', requireAuth, (req, res) => res.json({ user: req.user }));
module.exports = router;
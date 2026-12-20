exports.requireAuth = async (req, res, next) => {
  try {
    if (!req.session.userId) return res.status(401).json({ error: 'Please sign in to continue.' });
    const [rows] = await req.app.locals.db.execute(
      'SELECT id, name, email, role, status FROM users WHERE id = ? LIMIT 1', [req.session.userId]
    );
    if (!rows.length || rows[0].status !== 'active') {
      req.session.destroy(() => {});
      return res.status(401).json({ error: 'Your account is unavailable. Please contact support.' });
    }
    req.user = rows[0];
    next();
  } catch (error) { next(error); }
};
exports.requireAdmin = (req, res, next) => {
  if (req.user?.role !== 'admin') return res.status(403).json({ error: 'Administrator access required.' });
  next();
};
const router = require('express').Router();
const { requireAuth, requireAdmin } = require('../middleware/auth');
router.use(requireAuth, requireAdmin);
router.get('/overview', async (req,res,next) => {
  try {
    const db = req.app.locals.db;
    const [[users]] = await db.query('SELECT COUNT(*) AS total_users, SUM(status=\'active\') AS active_users, SUM(role=\'admin\') AS admins FROM users');
    const [[chats]] = await db.query('SELECT COUNT(*) AS total_chats FROM chats');
    const [[usage]] = await db.query('SELECT COUNT(*) AS total_messages, COALESCE(SUM(prompt_tokens),0) AS prompt_tokens, COALESCE(SUM(completion_tokens),0) AS completion_tokens FROM usage_logs');
    const [recent] = await db.query(`SELECT u.id,u.name,u.email,u.role,u.status,u.created_at,
      (SELECT COUNT(*) FROM chats c WHERE c.user_id=u.id) AS chat_count
      FROM users u ORDER BY u.created_at DESC LIMIT 20`);
    res.json({ users, chats, usage, recent });
  } catch(e) { next(e); }
});
router.patch('/users/:id/status', async (req,res,next) => {
  try {
    const status = req.body.status;
    if (!['active','suspended'].includes(status)) return res.status(400).json({error:'Invalid account status.'});
    if (Number(req.params.id) === req.user.id) return res.status(400).json({error:'You cannot suspend your own account.'});
    const [r] = await req.app.locals.db.execute('UPDATE users SET status=? WHERE id=? AND role<>\'admin\'', [status,req.params.id]);
    if (!r.affectedRows) return res.status(404).json({error:'User not found or cannot be changed.'});
    res.json({success:true});
  } catch(e) { next(e); }
});
module.exports = router;
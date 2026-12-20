const router = require('express').Router();
const OpenAI = require('openai');
const { requireAuth } = require('../middleware/auth');
router.use(requireAuth);

const allowedModels = ['gpt-4o-mini', 'gpt-4.1-mini'];
const getClient = () => {
  if (!process.env.OPENAI_API_KEY) {
    const error = new Error('The AI provider is not configured yet. Add OPENAI_API_KEY to your .env file.');
    error.status = 503; error.expose = true; throw error;
  }
  return new OpenAI({ apiKey: process.env.OPENAI_API_KEY });
};

router.get('/', async (req, res, next) => {
  try {
    const [rows] = await req.app.locals.db.execute(
      'SELECT id,title,model,created_at,updated_at FROM chats WHERE user_id=? ORDER BY updated_at DESC LIMIT 100', [req.user.id]
    );
    res.json({ chats: rows });
  } catch (e) { next(e); }
});
router.post('/', async (req, res, next) => {
  try {
    const model = allowedModels.includes(req.body.model) ? req.body.model : (process.env.OPENAI_DEFAULT_MODEL || 'gpt-4o-mini');
    const [r] = await req.app.locals.db.execute('INSERT INTO chats (user_id,title,model) VALUES (?, ?, ?)', [req.user.id,'New conversation',model]);
    res.status(201).json({ chat: { id: r.insertId, title: 'New conversation', model } });
  } catch (e) { next(e); }
});
router.get('/:id/messages', async (req, res, next) => {
  try {
    const [chats] = await req.app.locals.db.execute('SELECT id FROM chats WHERE id=? AND user_id=?', [req.params.id,req.user.id]);
    if (!chats.length) return res.status(404).json({ error: 'Conversation not found.' });
    const [messages] = await req.app.locals.db.execute(
      "SELECT id,role,content,created_at FROM messages WHERE chat_id=? AND role IN ('user','assistant') ORDER BY id ASC", [req.params.id]
    );
    res.json({ messages });
  } catch (e) { next(e); }
});
router.patch('/:id', async (req, res, next) => {
  try {
    const title = String(req.body.title || '').trim().slice(0,180);
    if (!title) return res.status(400).json({ error: 'A title is required.' });
    const [r] = await req.app.locals.db.execute('UPDATE chats SET title=? WHERE id=? AND user_id=?', [title,req.params.id,req.user.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Conversation not found.' });
    res.json({ success: true });
  } catch (e) { next(e); }
});
router.delete('/:id', async (req, res, next) => {
  try {
    const [r] = await req.app.locals.db.execute('DELETE FROM chats WHERE id=? AND user_id=?', [req.params.id,req.user.id]);
    if (!r.affectedRows) return res.status(404).json({ error: 'Conversation not found.' });
    res.json({ success: true });
  } catch (e) { next(e); }
});

router.post('/:id/messages', async (req, res, next) => {
  try {
    const chatId = Number(req.params.id);
    const content = String(req.body.content || '').trim();
    const requestedModel = String(req.body.model || '');
    const model = allowedModels.includes(requestedModel) ? requestedModel : (process.env.OPENAI_DEFAULT_MODEL || 'gpt-4o-mini');
    if (!Number.isSafeInteger(chatId)) return res.status(400).json({ error: 'Invalid conversation.' });
    if (!content || content.length > 12000) return res.status(400).json({ error: 'Message must be between 1 and 12,000 characters.' });
    const [chats] = await req.app.locals.db.execute('SELECT id,title FROM chats WHERE id=? AND user_id=?', [chatId,req.user.id]);
    if (!chats.length) return res.status(404).json({ error: 'Conversation not found.' });
    const db = req.app.locals.db;
    await db.execute('INSERT INTO messages (chat_id,role,content) VALUES (?,\'user\',?)', [chatId,content]);
    if (chats[0].title === 'New conversation') {
      const title = content.replace(/\s+/g,' ').slice(0,55) || 'New conversation';
      await db.execute('UPDATE chats SET title=?,model=? WHERE id=?', [title,model,chatId]);
    } else await db.execute('UPDATE chats SET model=? WHERE id=?', [model,chatId]);

    const [history] = await db.execute(
      "SELECT role,content FROM messages WHERE chat_id=? AND role IN ('user','assistant') ORDER BY id DESC LIMIT 20", [chatId]
    );
    const messages = [{ role: 'system', content: 'You are Exai, a helpful, clear, and thoughtful AI assistant. Use Markdown when it improves readability. If asked for code, provide complete and practical examples.' }, ...history.reverse()];
    const completion = await getClient().chat.completions.create({
      model, messages, max_tokens: Number(process.env.OPENAI_MAX_OUTPUT_TOKENS || 2000), stream: true, stream_options: { include_usage: true }
    });

    res.setHeader('Content-Type','text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control','no-cache, no-transform');
    res.setHeader('Connection','keep-alive');
    res.flushHeaders?.();
    let answer = '';
    let usage = { prompt_tokens: 0, completion_tokens: 0 };
    try {
      for await (const chunk of completion) {
        const delta = chunk.choices?.[0]?.delta?.content || '';
        if (delta) { answer += delta; res.write(`data: ${JSON.stringify({ type:'delta', content:delta })}\n\n`); }
        if (chunk.usage) usage = chunk.usage;
      }
      await db.execute('INSERT INTO messages (chat_id,role,content,prompt_tokens,completion_tokens) VALUES (?,\'assistant\',?,?,?)',
        [chatId,answer,usage.prompt_tokens || 0,usage.completion_tokens || 0]);
      await db.execute('INSERT INTO usage_logs (user_id,chat_id,model,prompt_tokens,completion_tokens) VALUES (?,?,?,?,?)',
        [req.user.id,chatId,model,usage.prompt_tokens || 0,usage.completion_tokens || 0]);
      res.write(`data: ${JSON.stringify({ type:'done', usage })}\n\n`);
      res.end();
    } catch (streamError) {
      res.write(`data: ${JSON.stringify({ type:'error', error:'The AI response was interrupted. Please try again.' })}\n\n`);
      res.end();
    }
  } catch (error) {
    if (res.headersSent) { res.write(`data: ${JSON.stringify({ type:'error', error:'The AI service could not complete this request.' })}\n\n`); return res.end(); }
    if (error.status === 401) { error = new Error('The OpenAI API key was rejected. Check OPENAI_API_KEY in your .env file.'); error.status=502; error.expose=true; }
    next(error);
  }
});
module.exports = router;
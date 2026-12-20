# Exai

**Exai** is a responsive AI chat workspace built with Node.js, Express, MySQL, and the OpenAI API. Its visual direction combines a bento-inspired layout, minimalism, and restrained brutalist details using white, deep burgundy, and red.

## Included in this first build

- Email/password registration and login with bcrypt password hashing.
- MySQL-backed sessions and user-owned conversation history.
- Streaming AI responses through the OpenAI Chat Completions API.
- Conversation creation, history loading, and deletion.
- Markdown-style text, lists, links, and fenced code rendering.
- Model selector for the supported models configured in the server.
- Admin overview with user, conversation, and token usage totals.
- Admin account suspension/reactivation controls.
- Authentication rate limiting and server-side API key handling.

## Requirements

- Node.js 20 or newer
- MySQL 8+ or a compatible MariaDB release
- An OpenAI API key with API billing enabled

> A ChatGPT subscription does not include OpenAI API usage. API access and billing are managed separately.

## Run locally with Laragon

1. Clone or download this repository into your Laragon web projects folder, for example `C:\\laragon\\www\\Exai`.
2. Start MySQL from Laragon.
3. Copy `.env.example` to `.env`.
4. Set `DB_HOST`, `DB_PORT`, `DB_NAME`, `DB_USER`, and `DB_PASSWORD` to match your local MySQL setup.
5. Set a long random `SESSION_SECRET` and your `OPENAI_API_KEY`.
6. Open a terminal in the project folder and run:

```bash
npm install
npm run db:init
npm start
```

7. Visit [http://localhost:3000](http://localhost:3000).

You can also run `npm run dev` during development if you want automatic restarts through nodemon.

## Create the administrator account

After the database has been initialized, run this from the project directory:

```bash
npm run admin:create -- admin@example.com "Use-a-unique-password-at-least-12-chars" "Exai Admin"
```

Use your own email and a unique password. The command creates the admin account or promotes the matching account to admin. Do not share the password or commit it to Git.

Alternatively, `INITIAL_ADMIN_EMAIL` can grant admin status when that exact email registers for the first time. The CLI command is the preferred setup method.

## Environment variables

See `.env.example` for all settings. Keep real credentials in `.env` only. The `.gitignore` file excludes it from Git.

## Important security notes

- The OpenAI key is read only by the Node.js server and is never sent to the browser.
- Passwords are hashed with bcrypt.
- Session cookies are HTTP-only and use SameSite=Lax.
- Auth endpoints are rate limited.
- Use HTTPS and set `NODE_ENV=production` behind a correctly configured reverse proxy before public deployment.
- Add CSRF protection, email verification, password reset, stronger admin audit logs, and production monitoring before opening registration to the public.

## Project structure

```text
Exai/
├── database/schema.sql
├── public/
│   ├── app.js
│   ├── index.html
│   └── styles.css
├── scripts/
│   ├── create-admin.js
│   └── init-db.js
├── src/
│   ├── middleware/auth.js
│   └── routes/
│       ├── admin.js
│       ├── auth.js
│       └── chats.js
├── .env.example
├── .gitignore
├── package.json
└── server.js
```

## Current stage

This is the initial functional foundation, not a production-ready launch. Run it locally, test registration/login, chat streaming, chat history, and admin controls, then continue with hardening and additional features.

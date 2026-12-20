# Exai

Exai is a minimalist AI chat workspace built with Node.js, Express, MySQL, and the OpenAI API.

## Project status

Initial project scaffold is being prepared. The application is designed around a responsive bento-grid interface with a white, deep burgundy, and red visual system.

## Requirements

- Node.js 20 or newer
- MySQL 8 or compatible MariaDB
- An OpenAI API key (ChatGPT subscription is separate from API billing)

## Setup

1. Copy `.env.example` to `.env` and configure the database and OpenAI settings.
2. Create the MySQL database and apply `database/schema.sql`.
3. Run `npm install`.
4. Run `npm start`.
5. Open `http://localhost:3000`.

Never commit `.env` or expose the OpenAI API key in browser code.
# Saloon App – Online Booking (React + Node + SQLite)

Light, mobile-friendly booking site. One small server, one database file.

- **Frontend:** React 18 + Vite (~50 KB gzip)
- **Backend:** Node.js 20 + Express
- **Database:** SQLite (single file, no separate DB server)
- **WhatsApp:** optional auto-notification (salon + customer) via Evolution API

## Features
- Services and rates in ₹, 1-hour slots, opening hours (Asia/Kolkata IST)
- **Rolling 7-day booking window:** regular appointments can be booked for today + the next 6 days (computed automatically from today's IST date)
- **Pending / Confirmed booking flow:** new bookings are created as `pending` and hold the slot immediately so double-booking is prevented; cancelling frees the slot right away
- **WhatsApp after booking:** right after a regular or wedding advance booking succeeds, the page redirects (`wa.me`) to WhatsApp with a prefilled message to the salon and shows a "Salon ko WhatsApp karein" fallback button on the success card
- Shaadi / makeup advance booking (any future date up to 2 years)
- Owner Portal at `/personal-update` (protected by `ADMIN_PASSWORD`): view upcoming bookings with `Pending` / `Confirmed` status badges, confirm or cancel bookings, disable/enable any 1-hour slot or full day (closed days show an "All day closed" status with all slots disabled on the booking page), and send prefilled WhatsApp confirmation to customers

## Run locally
```bash
npm install
npm run build          # installs client deps and builds React
cp .env.example .env   # then edit values
node --env-file=.env server/index.js
# open http://localhost:3000
```
Dev with hot reload: `npm run dev:server` and `npm run dev:client` (two terminals).

## Edit your details
- Services, prices, hours: top of `server/index.js`
- Phone, address, Instagram, Facebook, admin password: `.env`

## Deploy (easy way: Docker)
The `Dockerfile` builds the React app and serves everything from one container.
**Important:** mount a persistent disk at `/data`, or bookings are lost on restart.

**Render.com:** New Web Service -> connect Git repo -> Runtime: Docker -> add a Disk mounted at `/data` -> add the variables from `.env.example` (set `ADMIN_PASSWORD`!).

**Any VPS:**
```bash
docker build -t saloon-app .
docker run -d -p 80:3000 -v saloon-data:/data --env-file .env --restart unless-stopped saloon-app
```
Free plans without a persistent disk will lose the database. Use a plan with a disk or a small VPS.

## Free automatic owner WhatsApp alert (CallMeBot) – optional
If you want the server to automatically send a WhatsApp message to `SALON_PHONE` whenever a customer clicks Book (without needing Evolution API or Docker):
1. Check the active CallMeBot WhatsApp number on https://www.callmebot.com/ and save it in the salon owner's phone contacts.
2. Send `I allow callmebot to send me messages` to that number on WhatsApp from the owner's phone (`SALON_PHONE`).
3. CallMeBot replies with your API key. Put `CALLMEBOT_KEY=<your-key>` in `.env` and restart the server.

## WhatsApp auto-notification (Evolution API) – optional
1. Run Evolution API (https://github.com/evolution-foundation/evolution-api; needs PostgreSQL/MySQL + Redis).
2. Create an instance and connect a WhatsApp number (QR scan). Use a separate number, not the main salon number: Baileys mode is unofficial and numbers can get banned.
3. Set `EVO_URL`, `EVO_INSTANCE`, `EVO_KEY` in `.env`.
4. Check the `sendText` request format in the Evolution docs for your version (see `wa()` in `server/index.js`).
Leave them empty to turn it off.

## Security
- Set a strong `ADMIN_PASSWORD`. Keep `EVO_KEY` on the server only.
- Basic rate limiting is included.

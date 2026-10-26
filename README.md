# Tech Fortune Ghana: raffle app

React 18 + Vite 5 + Tailwind 4, mobile-first. Brand: `techfortune-brand` (`techfortunebrand.md` in the Shop app repo).

```sh
npm install
npm run dev        # http://localhost:5173
npm run build      # dist/
```

## Screens

| Route | Screen | Primary action |
| --- | --- | --- |
| `/` | Home: Deep Blue header, raffle tickets (prize value Gold Extra Bold on a Deep Blue stub, live draws Coral) | none: each ticket opens its raffle |
| `/raffles/:id` | Raffle detail: prize visual, prize value, ticket price, tickets left, draw date, sold bar | Coral **Buy tickets** (or **Watch the draw** / **See the winner** / **Count down to the draw**) |
| `/raffles/:id/buy` | Quantity → name + phone → pay (mobile money prompt) → Mint **You're in!** ticket | Coral **Continue…** / **Pay GH₵…** |
| `/raffles/:id/draw` | Coral countdown, then **Drawing now**, then the winner ticket (Gold winner and prize, Mint "Draw complete", perforated edge, dashed divider, gold star) | Coral **Buy tickets** while on sale |

## Data (real draws only)

The app ships with **no draws**: `public/raffles.json` is `[]`, and Home says "No draws open right now". Replace it
(or point `VITE_RAFFLES_URL` at an API) with real raffles:

```json
[{ "id": "…", "prize": "…", "prizeValue": 0, "imageUrl": "https://… (real prize photo, optional)",
   "ticketPrice": 0, "ticketsTotal": 0, "ticketsSold": 0, "drawAt": "2026-11-01T18:00:00Z",
   "winner": { "name": "…", "ticketNumber": "…", "photoUrl": "https://… (real photo, optional)" } }]
```

Amounts are in Ghana cedis. Without `imageUrl` / `photoUrl` the app shows a brand star graphic, never a stand-in photo.

## Payments

`VITE_API_URL` (see `.env.example`) is the ticket payment API: `POST /purchases {raffleId, quantity, name, phone}` →
`{id, status: pending|paid|failed, tickets?, message?}`, then `GET /purchases/:id` every 3 s until it isn't pending.
**Not built yet.** Without it, Pay explains that payments aren't switched on. It could sit on the existing Techfortune
Fleetbase stack (MojoPay collections already work there).

## Brand delivery notes

**Tokens** (`src/index.css`, Tailwind `@theme`; the default palette is removed so nothing else exists):
`navy #1B2E5A`, `mint #00C292`, `coral #FF685A`, `gold #F4C430`, `grey #7A7A7A`, `white #FFFFFF`
(also as `--brand-*` CSS variables).

**Baloo 2 scale**: hero 48 Extra Bold (prize on detail, countdown digits) · headline 32 Extra Bold (prize values, "You're
in!", winner) · title 22 Bold (screen and card titles, facts) · subhead 18 Semi Bold/Bold (buttons, prices) · body 16
Regular/Medium · caption 14 Bold (badges, step labels).

**Components**
- Button: fully rounded, 56 px tall, Bold 18. Primary Coral with **Deep Blue text**, secondary Deep Blue with white, disabled Warm Grey.
- Raffle ticket: white card, Deep Blue outline, Deep Blue prize stub, perforation (mask notches + dashed line), facts below.
- Status badge: Live draw = Coral, Winner drawn = Mint, Selling fast = Gold, Sold out = Deep Blue, Tickets on sale = outline.
- Success = Mint ticket with Deep Blue text. Countdown = Coral digits in Coral outlines on Deep Blue.

**Contrast decisions** (the brand says never to let a background kill text contrast):
gold on white is 1.6:1, so prize values sit on Deep Blue (8.1:1); white on Coral is 2.9:1, so Coral buttons carry Deep
Blue text (4.7:1); white on Mint is 2.3:1, so Mint carries Deep Blue text (5.8:1). Warm Grey on white is 4.3:1, so
grey text is kept at 16 px Medium or larger.

**Needs asset**
- The real logo (navy device mark with dot grid and mint swoosh) and app icon. Until then the header is the wordmark
  set in Baloo 2 with a gold star.
- Real prize photos and winner / hand-over photos.
- Real raffle data and the payment API.

**Not claimed anywhere**: regulatory approval, odds, guaranteed wins. Running raffles in Ghana normally needs a
National Lottery Authority licence; check before launch and add any licence details the NLA requires.

## Tests

`tests/screens.py` drives every screen with Playwright (webapp-testing) at 375×812: brand colours only, Baloo 2, no
sideways scroll, at most one Coral action, and each screen's brand rules. Test draws are stubbed in the browser by the
script and never ship.

```sh
VITE_API_URL=/api npx vite build --outDir dist-test --emptyOutDir
docker run --rm --ipc=host -v "$PWD":/app -w /app mcr.microsoft.com/playwright/python:v1.48.0-jammy sh -c \
  'pip install -q playwright==1.48.0 && python3 tests/with_server.py --server "python3 tests/spa_server.py dist-test 5173" --port 5173 -- python3 tests/screens.py'
```

Screenshots land in `tests/shots/`.

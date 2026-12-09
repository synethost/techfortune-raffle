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

## Data and payments: the Tech Fortune Ghana website

Draws, ticket payments and ticket numbers all live on the **Tech Fortune Ghana website** (Base44 app
`6897991a1e8dad449bf7309f`), so the website and this app sell from **one** ticket list, one ticket limit and one draw.
Set `VITE_FUNCTIONS_URL` (see `.env.example`) to the website's functions:

| Call (POST, JSON) | Website function | Notes |
| --- | --- | --- |
| Draws | `raffleAppRaffles` `{}` | Added for this app. Draws on sale (active, ticket raffles, started); finished draws for 7 days once a winner is **published** (`public_display`), else only for 24 hours after the draw time (the app shows "Live draw" until a winner appears). `ticketsTotal` is `null` when the draw has no cap or hides its sold count; the app then shows no "tickets left" figures. |
| Buy | `initiatePayment` `{raffleId, ticketQuantity, playerName, phoneNumber, purchaseType: "raffle", frontendOrigin}` | The website's own (its Buy button uses it): checks the draw and cap, prices the tickets (first-time buyer discount included), blacklist and rate limit, sends the MojoPay MoMo prompt. Returns `payment_id` and the charged `amount`; on a MojoPay failure it may return a Paystack `paymentUrl`, which the app opens after saving the order on the device (localStorage `tf-pending-purchase`). The website sends the payer back to `${frontendOrigin}/PaymentSuccess?payment_id=…`, so `frontendOrigin` is the app's full address including the base path; that page (`src/screens/PaymentReturn.tsx`) checks the payment with the saved phone and shows the tickets. Refusals come back as `{success: false, error}` and are shown as is. |
| Status | `raffleAppPurchaseStatus` `{payment_id, phone}` | Added for this app. `{id, status: pending|paid|failed, tickets?, message?, amount}`. Answers only when `phone` is the number that paid (else 404). `paid` only once the website has issued the tickets. |

Tickets are created by the website (`mojoPayOmniWebhook`) when MojoPay confirms the payment, never by this app.
The functions allow calls from any origin, so the app can be hosted anywhere.

Without `VITE_FUNCTIONS_URL` the app reads `public/raffles.json` (empty: "No draws open right now") and Pay explains that
payments aren't switched on. `raffles.json` uses the same shape as `raffleAppRaffles`:

```json
[{ "id": "…", "prize": "…", "prizeValue": 0, "imageUrl": "https://… (real prize photo, optional)",
   "ticketPrice": 0, "ticketsTotal": 0, "ticketsSold": 0, "drawAt": "2026-11-01T18:00:00Z",
   "winner": { "name": "…", "ticketNumber": "…", "photoUrl": "https://… (real photo, optional)" } }]
```

Amounts are in Ghana cedis. Without `imageUrl` / `photoUrl` the app shows a brand star graphic, never a stand-in photo.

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
sideways scroll, at most one Coral action, and each screen's brand rules. Test draws and the three website functions
are stubbed in the browser by the script (`/fn/…`); nothing reaches the website and no test data ships.

```sh
VITE_FUNCTIONS_URL=http://127.0.0.1:5173/fn npx vite build --outDir dist-test --emptyOutDir
docker run --rm --ipc=host -v "$PWD":/app -w /app mcr.microsoft.com/playwright/python:v1.48.0-jammy sh -c \
  'pip install -q playwright==1.48.0 && python3 tests/with_server.py --server "python3 tests/spa_server.py dist-test 5173" --port 5173 -- python3 tests/screens.py'
```

Screenshots land in `tests/shots/`.

GitHub Actions (`.github/workflows/ci.yml`) runs the production build and these screen tests on every push to `main`
and every pull request; screenshots are uploaded only when a check fails.

## Deploy (GitHub Pages)

`.github/workflows/deploy.yml` publishes to GitHub Pages after CI passes on a push to `main` (only the commit CI tested),
or when run by hand from the Actions tab. One-time setup:

1. Settings → Pages → Source: **GitHub Actions**. (Pages on a private repo needs a paid GitHub plan.)
2. The site is then at `https://synethost.github.io/techfortune-raffle/`; the workflow builds for that path.
3. Own address: add the DNS record `raffle CNAME synethost.github.io.` at the domain's DNS (20i/StackDNS), then
   Settings → Pages → Custom domain `raffle.techfortunegh.com` and Enforce HTTPS. Re-run Deploy: it picks up the
   custom domain and builds for `/`.

Deep links (`/raffles/<id>/buy`) work through `404.html`, a copy of `index.html`.

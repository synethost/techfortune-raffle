"""Screen checks for the Tech Fortune Ghana raffle app (webapp-testing / Playwright).

TEST DATA ONLY: the draws, names and numbers below are stubbed into the browser with page.route so each screen can be
exercised. They never ship: the app's own public/raffles.json is empty.
"""
import json
import os
import re
import sys
from datetime import datetime, timedelta, timezone

from playwright.sync_api import sync_playwright

BASE = 'http://127.0.0.1:5173'
# Run the dev server with VITE_FUNCTIONS_URL=http://127.0.0.1:5173/fn: the website's functions are stubbed below.
FN = '**/fn/'
SHOTS = os.path.join(os.path.dirname(__file__), 'shots')
os.makedirs(SHOTS, exist_ok=True)
PALETTE = {'rgb(27, 46, 90)', 'rgb(0, 194, 146)', 'rgb(255, 104, 90)', 'rgb(244, 196, 48)', 'rgb(122, 122, 122)', 'rgb(255, 255, 255)'}
NOW = datetime.now(timezone.utc)
iso = lambda delta: (NOW + delta).isoformat().replace('+00:00', 'Z')

FIXTURE = [
    {'id': 'test-open', 'prize': 'Test prize A', 'prizeValue': 5000, 'ticketPrice': 10, 'ticketsTotal': 500, 'ticketsSold': 120, 'drawAt': iso(timedelta(days=2, hours=3))},
    {'id': 'test-live', 'prize': 'Test prize B', 'prizeValue': 12000, 'ticketPrice': 20, 'ticketsTotal': 300, 'ticketsSold': 300, 'drawAt': iso(-timedelta(minutes=5))},
    {'id': 'test-fast', 'prize': 'Test prize C', 'prizeValue': 800, 'ticketPrice': 5, 'ticketsTotal': 100, 'ticketsSold': 95, 'drawAt': iso(timedelta(hours=6))},
    {'id': 'test-drawn', 'prize': 'Test prize D', 'prizeValue': 2500, 'ticketPrice': 10, 'ticketsTotal': 200, 'ticketsSold': 200, 'drawAt': iso(-timedelta(days=1)),
     'winner': {'name': 'Test Winner', 'ticketNumber': 'T-0042'}},
    # No published ticket limit (website: no cap, or show_tickets_sold off).
    {'id': 'test-nocap', 'prize': 'Test prize E', 'prizeValue': 900, 'ticketPrice': 5, 'ticketsTotal': None, 'ticketsSold': 0, 'drawAt': iso(timedelta(days=4))},
]
# Real ticket number format (mojoPayOmniWebhook): long, must wrap on a 375 px screen.
TICKETS = ['TF-1796140343237-1CF6FU-0', 'TF-1796140343237-8KQ2ZD-1', 'TF-1796140343237-P0WX3M-2']

failures = []


def check(name, ok, detail=''):
    print(('PASS ' if ok else 'FAIL ') + name + (f' ({detail})' if detail and not ok else ''))
    if not ok:
        failures.append(name)


def colours_used(page):
    return set(page.evaluate("""() => {
        const out = new Set();
        for (const el of document.querySelectorAll('body *')) {
            const s = getComputedStyle(el);
            if (s.display === 'none' || s.visibility === 'hidden') continue;
            const props = ['color', 'backgroundColor'];
            if (parseFloat(s.borderTopWidth) > 0) props.push('borderTopColor');
            if (el.tagName === 'svg' || el.closest('svg')) props.push('fill');
            for (const p of props) {
                const v = s[p];
                if (v && v !== 'rgba(0, 0, 0, 0)' && v !== 'transparent' && v !== 'none') out.add(v);
            }
        }
        return [...out];
    }"""))


def common(page, screen):
    page.wait_for_load_state('networkidle')
    page.wait_for_timeout(800)  # let the one-time celebration finish
    page.screenshot(path=f'{SHOTS}/{screen}.png', full_page=True)
    off = colours_used(page) - PALETTE
    check(f'{screen}: only brand colours', not off, str(off))
    font = page.evaluate("getComputedStyle(document.body).fontFamily")
    check(f'{screen}: Baloo 2', font.startswith('"Baloo 2"'), font)
    check(f'{screen}: no sideways scroll', page.evaluate('document.documentElement.scrollWidth <= innerWidth'))
    coral_buttons = page.evaluate("""() => [...document.querySelectorAll('a,button')].filter(b => getComputedStyle(b).backgroundColor === 'rgb(255, 104, 90)').length""")
    check(f'{screen}: at most one Coral action', coral_buttons <= 1, str(coral_buttons))


def style(page, selector, prop):
    return page.locator(selector).first.evaluate(f'el => getComputedStyle(el).{prop}')


with sync_playwright() as p:
    browser = p.chromium.launch(headless=True)
    page = browser.new_page(viewport={'width': 375, 'height': 812}, device_scale_factor=2)
    errors = []
    page.on('pageerror', lambda e: errors.append(str(e)))
    # The stubbed 400 refusal (3f) is logged by Chrome as a failed resource; it is expected.
    page.on('console', lambda m: m.type == 'error' and 'status of 400' not in m.text and errors.append(m.text))

    draws = {'list': []}
    page.route(FN + 'raffleAppRaffles', lambda route: route.fulfill(json=draws['list']))

    # Empty list: the shipped state.
    page.goto(BASE)
    common(page, '0-home-empty')
    check('home empty: says no draws are open', page.get_by_text('No draws open right now').is_visible())

    # Stubbed draws and payment functions from here on.
    draws['list'] = FIXTURE
    polls = {'n': 0}
    pay = {'mode': 'ok'}

    def initiate(route):
        body = json.loads(route.request.post_data)
        if pay['mode'] == 'refuse':
            return route.fulfill(status=400, json={'success': False, 'error': 'Only 2 ticket(s) remaining.'})
        check('pay: sends the website\'s initiatePayment fields', {k: v for k, v in body.items() if k != 'frontendOrigin'} == {'raffleId': 'test-open', 'ticketQuantity': 3, 'playerName': 'Ama Test', 'phoneNumber': '0241234567', 'purchaseType': 'raffle'} and body.get('frontendOrigin') == BASE, str(body))
        return route.fulfill(json={'success': True, 'payment_id': 'p1', 'provider': 'mojopay', 'amount': 30, 'paymentReference': 'PAY-1-ABC'})

    def status(route):
        body = json.loads(route.request.post_data)
        check('status: sends payment id and the paying phone', body == {'payment_id': 'p1', 'phone': '0241234567'}, str(body))
        polls['n'] += 1
        if pay['mode'] == 'fail':
            return route.fulfill(json={'id': 'p1', 'status': 'failed', 'message': "The payment didn't go through, so nothing left your wallet. You can try again."})
        return route.fulfill(json={'id': 'p1', 'status': 'paid', 'tickets': TICKETS, 'amount': 30} if polls['n'] > 1 else {'id': 'p1', 'status': 'pending', 'amount': 30})

    page.route(FN + 'initiatePayment', initiate)
    page.route(FN + 'raffleAppPurchaseStatus', status)

    # 1. Home
    page.goto(BASE)
    common(page, '1-home')
    check('home: Deep Blue header', style(page, 'header', 'backgroundColor') == 'rgb(27, 46, 90)')
    prize = page.get_by_text('GH₵5,000').first
    check('home: prize value in Gold', prize.evaluate('el => getComputedStyle(el).color') == 'rgb(244, 196, 48)')
    check('home: prize value Extra Bold', prize.evaluate('el => getComputedStyle(el).fontWeight') == '800')
    live = page.get_by_text('Live draw').first
    check('home: live draw flagged Coral', live.evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(255, 104, 90)')
    titles = page.locator('ul[aria-label=Draws] h2').all_inner_texts()
    check('home: live draw listed first', titles[0] == 'Test prize B', str(titles))
    check('home: white ticket cards', style(page, 'article', 'backgroundColor') == 'rgb(255, 255, 255)')
    check('home: every card shows a status', page.locator('article').count() == 5 and all(t.strip() for t in page.locator('article span.rounded-full.px-3').all_inner_texts()))

    # 2. Raffle detail
    page.get_by_role('link', name='Test prize A, prize worth GH₵5,000').click()
    page.wait_for_url('**/raffles/test-open')
    common(page, '2-detail')
    check('detail: prize visual', page.get_by_role('img', name='Test prize A').is_visible())
    check('detail: ticket price', page.get_by_text('GH₵10', exact=True).is_visible())
    check('detail: tickets remaining', page.get_by_text('380').is_visible())
    cta = page.get_by_role('link', name='Buy tickets')
    check('detail: Coral CTA', cta.evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(255, 104, 90)')

    # 3. Purchase: quantity -> details -> pay -> Mint success
    cta.click()
    page.wait_for_url('**/buy')
    page.get_by_role('button', name='One ticket more').click()
    page.get_by_role('button', name='One ticket more').click()
    common(page, '3a-quantity')
    check('buy: total updates', page.get_by_text('Total GH₵30').is_visible())
    page.get_by_role('button', name='Continue with 3 tickets').click()
    page.get_by_label('Full name').fill('Ama Test')
    page.get_by_label('Mobile money number').fill('12345')
    page.get_by_role('button', name='Continue to payment').click()
    check('buy: rejects a bad phone number', page.get_by_role('alert').inner_text().startswith('Enter a Ghana mobile number'))
    page.get_by_label('Mobile money number').fill('+233 24 123 4567')
    common(page, '3b-details')
    page.get_by_role('button', name='Continue to payment').click()
    common(page, '3c-pay')
    check('buy: pay button shows total', page.get_by_role('button', name='Pay GH₵30').is_visible())
    page.get_by_role('button', name='Pay GH₵30').click()
    prompt = page.get_by_role('status').inner_text()
    check('buy: waits for MoMo approval', prompt.startswith('Approve the mobile money prompt on 0241234567 to pay GH₵30'), prompt)
    check('buy: MTN approvals tip', '*170#' in prompt, prompt)
    page.get_by_text("You're in!").wait_for(timeout=15000)
    common(page, '3d-success')
    success = page.locator('section[aria-labelledby=success-title]')
    check('buy: success is Mint', success.evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(0, 194, 146)')
    check('buy: ticket numbers shown', page.get_by_text(TICKETS[2]).is_visible())

    # 3e. No published limit: no "left" figures, still buyable.
    page.goto(f'{BASE}/raffles/test-nocap')
    common(page, '3e-nocap-detail')
    check('no cap: no tickets-left figure', page.get_by_text('Tickets left').count() == 0 and page.get_by_text('of tickets sold').count() == 0)
    page.get_by_role('link', name='Buy tickets').click()
    page.wait_for_url('**/buy')
    # The buy screen shows only its header until the draw list has loaded: wait for the copy instead of checking at once.
    copy = page.get_by_text('GH₵5 each. up to 20 per order.')
    try:
        copy.wait_for(timeout=5000)
    except Exception:
        pass
    check('no cap: quantity copy without a count', copy.is_visible())

    # 3f. The website refuses (e.g. the cap was reached meanwhile): its message is shown, no prompt.
    pay['mode'] = 'refuse'
    page.goto(f'{BASE}/raffles/test-open/buy')
    page.get_by_role('button', name='Continue with 1 ticket').click()
    page.get_by_label('Full name').fill('Ama Test')
    page.get_by_label('Mobile money number').fill('0241234567')
    page.get_by_role('button', name='Continue to payment').click()
    page.get_by_role('button', name='Pay GH₵10').click()
    page.get_by_role('alert').wait_for(timeout=5000)
    check('refused: shows the website\'s reason', page.get_by_role('alert').inner_text() == 'Only 2 ticket(s) remaining.', page.get_by_role('alert').inner_text())

    # 3g. Prompt declined: failure message, Pay can be pressed again.
    pay['mode'] = 'fail'
    page.unroute(FN + 'initiatePayment')
    page.route(FN + 'initiatePayment', lambda route: route.fulfill(json={'success': True, 'payment_id': 'p1', 'provider': 'mojopay', 'amount': 10}))
    page.get_by_role('button', name='Pay GH₵10').click()
    page.get_by_text("didn't go through").wait_for(timeout=10000)
    common(page, '3g-failed')
    check('failed: Pay available again', page.get_by_role('button', name='Pay GH₵10').is_enabled())
    pay['mode'] = 'ok'
    page.goto(f'{BASE}/raffles/test-open/buy')  # back to the success flow's draw for the countdown below
    page.goto(f'{BASE}/raffles/test-open')

    # 3h. Paystack fallback: the app remembers the order, the website sends the payer back to /PaymentSuccess.
    page.unroute(FN + 'initiatePayment')
    page.unroute(FN + 'raffleAppPurchaseStatus')
    page.route(FN + 'initiatePayment', lambda route: route.fulfill(json={'success': True, 'payment_id': 'p2', 'provider': 'paystack', 'amount': 10, 'paymentUrl': f'{BASE}/PaymentSuccess?payment_id=p2'}))
    returned = {'n': 0, 'bodies': []}

    def status_return(route):
        returned['n'] += 1
        returned['bodies'].append(json.loads(route.request.post_data))
        return route.fulfill(json={'id': 'p2', 'status': 'paid', 'tickets': TICKETS[:1], 'amount': 10} if returned['n'] > 1 else {'id': 'p2', 'status': 'pending', 'amount': 10})

    page.route(FN + 'raffleAppPurchaseStatus', status_return)
    page.goto(f'{BASE}/raffles/test-open/buy')
    page.get_by_role('button', name='Continue with 1 ticket').click()
    page.get_by_label('Full name').fill('Ama Test')
    page.get_by_label('Mobile money number').fill('0241234567')
    page.get_by_role('button', name='Continue to payment').click()
    page.get_by_role('button', name='Pay GH₵10').click()
    page.wait_for_url('**/PaymentSuccess?payment_id=p2')
    page.get_by_text("You're in!").wait_for(timeout=15000)
    common(page, '3h-paystack-return')
    check('return: checks the payment with the saved phone', all(b == {'payment_id': 'p2', 'phone': '0241234567'} for b in returned['bodies']) and returned['bodies'], str(returned['bodies']))
    check('return: ticket number shown', page.get_by_text(TICKETS[0]).is_visible())
    check('return: saved order cleared once paid', page.evaluate("localStorage.getItem('tf-pending-purchase')") is None)

    # 3i. Return page for an order this device doesn't know: no lookup, SMS message.
    returned['n'] = 0
    returned['bodies'].clear()
    page.goto(f'{BASE}/PaymentSuccess?payment_id=unknown')
    common(page, '3i-return-unknown')
    check('return unknown: thanks + SMS message', page.get_by_text('Thanks for paying').is_visible() and page.get_by_text('by SMS').is_visible())
    check('return unknown: no status lookup', not returned['bodies'], str(returned['bodies']))

    # 4a. Countdown
    page.goto(f'{BASE}/raffles/test-open/draw')
    common(page, '4a-countdown')
    digit = page.locator('[role=timer] span.text-hero').first
    check('draw: countdown digits Coral', digit.evaluate('el => getComputedStyle(el).color') == 'rgb(255, 104, 90)')
    first = page.locator('[role=timer]').inner_text()
    page.wait_for_timeout(1500)
    check('draw: countdown ticks', page.locator('[role=timer]').inner_text() != first)

    # 4b. Winner
    page.goto(f'{BASE}/raffles/test-drawn/draw')
    common(page, '4b-winner')
    check('winner: name in Gold', style(page, '#winner-name', 'color') == 'rgb(244, 196, 48)')
    check('winner: prize value in Gold', page.get_by_text('GH₵2,500').evaluate('el => getComputedStyle(el).color') == 'rgb(244, 196, 48)')
    check('winner: result confirmed in Mint', page.get_by_text('Draw complete').evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(0, 194, 146)')
    check('winner: perforated edge', 'radial-gradient' in style(page, 'article.ticket', 'maskImage'))
    check('winner: dashed divider', style(page, 'article .perforation', 'borderTopStyle') == 'dashed')
    check('winner: gold star', page.locator('article svg.fill-gold').count() >= 1)
    check('winner: no photo without a real one', page.locator('article img').count() == 0)

    # Live draw without a winner yet.
    page.goto(f'{BASE}/raffles/test-live/draw')
    common(page, '4c-drawing-now')
    check('live: shows drawing now', page.get_by_text('Drawing now').is_visible())

    # Reduced motion: no animation on the celebration.
    rm = browser.new_page(viewport={'width': 375, 'height': 812}, reduced_motion='reduce')
    rm.route(FN + 'raffleAppRaffles', lambda route: route.fulfill(json=FIXTURE))
    rm.goto(f'{BASE}/raffles/test-drawn/draw')
    rm.wait_for_load_state('networkidle')
    check('reduced motion: celebration is still', rm.locator('.celebrate-star').first.evaluate('el => getComputedStyle(el).animationName') == 'none')

    check('no console errors', not errors, '; '.join(errors[:3]))
    browser.close()

print(f'\n{len(failures)} failed' if failures else '\nall passed')
sys.exit(1 if failures else 0)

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
]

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
    page.on('console', lambda m: m.type == 'error' and errors.append(m.text))

    # Empty list: the shipped state.
    page.goto(BASE)
    common(page, '0-home-empty')
    check('home empty: says no draws are open', page.get_by_text('No draws open right now').is_visible())

    # Stubbed draws and payment API from here on.
    page.route('**/raffles.json', lambda route: route.fulfill(json=FIXTURE))
    polls = {'n': 0}

    def purchases(route):
        req = route.request
        if req.method == 'POST':
            body = json.loads(req.post_data)
            check('pay: sends quantity, name and normalised phone', body == {'raffleId': 'test-open', 'quantity': 3, 'name': 'Ama Test', 'phone': '0241234567'}, str(body))
            return route.fulfill(json={'id': 'p1', 'status': 'pending'})
        polls['n'] += 1
        return route.fulfill(json={'id': 'p1', 'status': 'paid', 'tickets': ['T-0101', 'T-0102', 'T-0103']} if polls['n'] > 1 else {'id': 'p1', 'status': 'pending'})

    page.route(re.compile(r'/api/purchases(/|$)'), purchases)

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
    check('home: every card shows a status', page.locator('article').count() == 4 and all(t.strip() for t in page.locator('article span.rounded-full.px-3').all_inner_texts()))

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
    check('buy: waits for MoMo approval', page.get_by_role('status').inner_text().startswith('Approve the mobile money prompt'))
    page.get_by_text("You're in!").wait_for(timeout=15000)
    common(page, '3d-success')
    success = page.locator('section[aria-labelledby=success-title]')
    check('buy: success is Mint', success.evaluate('el => getComputedStyle(el).backgroundColor') == 'rgb(0, 194, 146)')
    check('buy: ticket numbers shown', page.get_by_text('T-0103').is_visible())

    # 4a. Countdown
    page.get_by_role('link', name='Count down to the draw').click()
    page.wait_for_url('**/draw')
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
    rm.route('**/raffles.json', lambda route: route.fulfill(json=FIXTURE))
    rm.goto(f'{BASE}/raffles/test-drawn/draw')
    rm.wait_for_load_state('networkidle')
    check('reduced motion: celebration is still', rm.locator('.celebrate-star').first.evaluate('el => getComputedStyle(el).animationName') == 'none')

    check('no console errors', not errors, '; '.join(errors[:3]))
    browser.close()

print(f'\n{len(failures)} failed' if failures else '\nall passed')
sys.exit(1 if failures else 0)

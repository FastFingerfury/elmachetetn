#!/usr/bin/env python3
"""Build index.html and menu.html for the El Machete concept site.

Edit the data below (menu sections, links, placeholders), then run:
    python3 tools/build.py
Shared pieces (head, concept banner, drawer, footer, dock) live here so both pages stay in sync.
"""
import html
import json
import os

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))

# ---------------------------------------------------------------- site facts
SITE_URL = 'https://elmachetetn.com'      # final domain (used in schema.org); preview may run elsewhere
NAME = 'El Machete Mexican Bar & Grill'
STREET = '211 Milestone Commons, Suite 1'
CITY, REGION, ZIP = 'Dandridge', 'TN', '37725'
MAPS = 'https://www.google.com/maps/search/?api=1&query=El+Machete+Mexican+Bar+and+Grill+211+Milestone+Commons+Dandridge+TN+37725'
DOORDASH = 'https://www.doordash.com/store/50989152'
FACEBOOK = 'https://www.facebook.com/p/El-Machete-Mexican-Restaurant-61584974187410/'
CONCEPT = True   # True: concept banner + noindex. Flip to False only once the owners sign off.

def ph(label, cls=''):
    """Visible placeholder for facts we don't have yet."""
    return '<span class="ph%s">%s</span>' % ((' ' + cls) if cls else '', label)

PHONE = ph('[PHONE]', 'ph-phone')
HOURS = ph('[HOURS]')

# ---------------------------------------------------------------- menu data
# price: '$16' for a real price, None for unknown. img: file in assets/img (no extension).
# feature=True: big slat card with the dish breaking out. img without feature: 2-up card. No img: text row.
V, GF, HOT = 'V', 'GF', 'HOT'
MENU = [
  ('fajitas', 'Fajitas', [
    dict(name='Texas Fajitas', desc='Steak, chicken and shrimp, sizzling, with rice, beans, pico and tortillas.', price='$16',
         img='d-fajitas', alt='Texas Fajitas: steak, chicken and shrimp on a sizzling skillet', feature=True, imgcls='wide'),
    dict(name='Steak Fajitas', price='$15', est=True, desc='Grilled steak, peppers and onions.'),
    dict(name='Chicken Fajitas', price='$14', est=True, desc='Grilled chicken, peppers and onions.'),
    dict(name='Veggie Fajitas', price='$12', est=True, desc='Grilled peppers, onions and mushrooms.', tags=[V]),
  ]),
  ('tacos', 'Tacos', [
    dict(name='Street Tacos', price='$12', est=True, desc='Three tacos, your meat, onion, cilantro and lime.', img='d-steak-tacos', alt='Three steak tacos with onion, cilantro and lime', kw='asada steak'),
    dict(name='Birria Tacos', price='$14', est=True, desc='Crispy beef tacos with consomé for dipping.', img='d-birria', alt='Birria tacos with a cup of consomé'),
    dict(name='Single Taco', price='$3.50', est=True, desc='Any meat, corn or flour tortilla.'),
  ]),
  ('burritos', 'Burritos', [
    dict(name='Burrito', price='$11', est=True, desc='Your meat, rice, beans and cheese, grilled.', img='d-burrito', alt='Burrito cut in half, filled with beef, rice, beans and cheese'),
    dict(name='Chimichanga', price='$12', est=True, desc='Fried burrito with guac, pico and crema.', img='d-chimichanga', alt='Chimichanga topped with guacamole, pico and crema'),
    dict(name='Burrito Supreme', price='$12', est=True, desc='Smothered in red sauce and melted cheese.'),
  ]),
  ('plates', 'Plates', [
    dict(name='Carne Asada', desc='Grilled steak plate with rice, beans and tortillas.', price='$17', img='steak', alt='Grilled steak', feature=True, kw='steak'),
    dict(name='Enchiladas', price='$11', est=True, desc='Three in red sauce, with rice and beans.', img='d-enchiladas', alt='Enchiladas in red sauce with rice and beans'),
    dict(name='Gordita Plate', price='$11', est=True, desc='Stuffed corn pocket, rice and beans.', img='d-gordita', alt='Gordita stuffed with shredded beef, with rice and beans'),
    dict(name='Pollo Asado', price='$14', est=True, desc='Grilled chicken plate with rice and beans.', kw='chicken'),
  ]),
  ('starters', 'Starters', [
    dict(name='Nachos Supremos', price='$12', est=True, desc='Beef, cheese sauce, jalapeños, crema.', img='d-nachos', alt='Nachos with ground beef, cheese sauce, jalapeños and crema'),
    dict(name='Quesadilla', price='$11', est=True, desc='Chicken and cheese, with guac and pico.', img='d-quesadilla', alt='Chicken quesadilla with guacamole and pico'),
    dict(name='Chips & Salsa', price='$4', est=True, desc='Warm chips with the house salsa.', tags=[V]),
    dict(name='Guacamole', price='$7', est=True, desc='Avocado, onion, tomato, cilantro and lime.', tags=[V, GF]),
    dict(name='Queso Dip', price='$6', est=True, desc='Melted white cheese dip.', tags=[V], kw='cheese'),
  ]),
  ('seafood', 'Seafood', [
    dict(name='Shrimp & Rice', price='$15', est=True, desc='Sautéed shrimp with peppers and onions over rice.', img='shrimp-bowl', alt='Shrimp and rice in a blue bowl', feature=True, imgcls='tall', kw='camarones'),
    dict(name='Camarones a la Diabla', price='$16', est=True, desc='Shrimp in a hot red chile sauce.', tags=[HOT], kw='spicy shrimp'),
  ]),
  ('drinks', 'Drinks', [
    dict(name='Margarita', price='$8', est=True, desc='On the rocks or frozen, salt on the rim.', kw='tequila'),
    dict(name='Mexican Beer', price='$4.50', est=True, desc='[BRANDS ON TAP OR BOTTLED]', kw='cerveza'),
    dict(name='Horchata', price='$3.50', est=True, desc='Sweet rice and cinnamon drink.', tags=[V]),
  ]),
]

# ---------------------------------------------------------------- icons
def icon(path, size=20, sw=2):
    return ('<svg width="%d" height="%d" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="%s" '
            'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">%s</svg>') % (size, size, sw, path)
I_PHONE = '<path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72c.13.96.36 1.9.7 2.81a2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45c.91.34 1.85.57 2.81.7A2 2 0 0 1 22 16.92z"/>'
I_PIN = '<path d="M21 10c0 7-9 13-9 13s-9-6-9-13a9 9 0 0 1 18 0z"/><circle cx="12" cy="10" r="3"/>'
I_MENU = '<path d="M4 4h16v16H4z"/><path d="M8 9h8M8 13h8M8 17h5"/>'
I_BAG = '<path d="M6 2 3 6v14a2 2 0 0 0 2 2h14a2 2 0 0 0 2-2V6l-3-4z"/><path d="M3 6h18"/><path d="M16 10a4 4 0 0 1-8 0"/>'
I_CLOCK = '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>'
I_BURGER = '<path d="M4 7h16M4 12h16M4 17h16"/>'
I_X = '<path d="M6 6l12 12M18 6 6 18"/>'
I_SEARCH = '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>'
I_DINE = '<path d="M3 11h18"/><path d="M5 11V7a7 7 0 0 1 14 0v4"/><path d="M6 11v9M18 11v9"/>'
I_EXT = '<path d="M7 17 17 7M8 7h9v9"/>'

EXT = 'target="_blank" rel="noopener"'

# ---------------------------------------------------------------- shared parts
def head(title, desc, css, path, schema):
    robots = '<meta name="robots" content="noindex, nofollow">\n' if CONCEPT else ''
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<title>{html.escape(title)}</title>
<meta name="description" content="{html.escape(desc)}">
{robots}<meta name="theme-color" content="#24170F">
<link rel="canonical" href="{SITE_URL}{path}">
<meta property="og:type" content="restaurant.restaurant">
<meta property="og:title" content="{html.escape(title)}">
<meta property="og:description" content="{html.escape(desc)}">
<meta property="og:image" content="{SITE_URL}/assets/img/og.jpg">
<meta name="twitter:card" content="summary_large_image">
<link rel="icon" type="image/png" href="icon-512.png">
<link rel="apple-touch-icon" href="apple-touch-icon.png">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Bowlby+One&amp;family=Shrikhand&amp;family=Inter:wght@400;500;600;700;800&amp;display=swap" rel="stylesheet">
<link rel="stylesheet" href="assets/site.css">
<link rel="stylesheet" href="assets/{css}.css">
<script type="application/ld+json">
{json.dumps(schema, indent=1, ensure_ascii=False)}
</script>
</head>
<body>
<a class="sr" href="#main">Skip to content</a>
<div class="pg">
'''

def banner():
    if not CONCEPT:
        return ''
    return ('<div class="cbar" role="note"><b>Concept preview</b><span>Not the official El Machete website. '
            'No orders are taken here.</span></div>\n')

def drawer():
    return f'''<div class="drawer" id="drawer" hidden>
<button class="drawer-bg" type="button" data-close-drawer aria-label="Close menu" tabindex="-1"></button>
<div class="drawer-panel slat" role="dialog" aria-modal="true" aria-label="Site menu">
<div class="drawer-top"><img src="assets/img/logo-sticker.webp" alt="El Machete" width="190" height="39"><button class="ibtn ibtn-c" type="button" data-close-drawer aria-label="Close menu">{icon(I_X, 22, 2.4)}</button></div>
<nav aria-label="Site">
<a href="index.html">Home</a>
<a href="menu.html">Menu</a>
<a href="menu.html#drinks">Drinks</a>
<a href="index.html#visit">Hours &amp; directions</a>
<a href="{DOORDASH}" {EXT}>Delivery <span>DoorDash</span></a>
<a href="{FACEBOOK}" {EXT}>Facebook <span>Updates</span></a>
</nav>
<a class="btn btn-c" href="#call" data-call>{icon(I_PHONE, 18, 2.2)}Call to order</a>
<p class="drawer-info">{STREET}<br>{CITY}, {REGION} {ZIP}</p>
</div>
</div>
<div class="toast" id="toast" role="status" aria-live="polite" hidden></div>
'''

def footer():
    note = 'Concept preview, not the official El Machete website.' if CONCEPT else ''
    return f'''<footer class="foot slat">
<img src="assets/img/logo.webp" alt="{html.escape(NAME)}" width="240" height="37" loading="lazy">
<p>{STREET} · {CITY}, {REGION} {ZIP}<br>{note}</p>
<nav aria-label="Elsewhere"><a href="menu.html">Menu</a><a href="{MAPS}" {EXT}>Directions</a><a href="{FACEBOOK}" {EXT}>Facebook</a><a href="{DOORDASH}" {EXT}>DoorDash</a></nav>
</footer>
'''

def dock(middle):
    return f'''<nav class="dock" aria-label="Quick actions">
<a href="#call" data-call>{icon(I_PHONE)}Call</a>
{middle}
<a href="{MAPS}" {EXT}>{icon(I_PIN)}Directions</a>
</nav>
'''

def tail(scripts):
    s = ''.join('<script src="assets/%s.js" defer></script>\n' % n for n in scripts)
    return '</div>\n' + s + '</body>\n</html>\n'

def restaurant_schema(extra=None):
    d = {
        '@context': 'https://schema.org',
        '@type': 'Restaurant',
        '@id': SITE_URL + '/#restaurant',
        'name': NAME,
        'url': SITE_URL + '/',
        'image': SITE_URL + '/assets/img/og.jpg',
        'logo': SITE_URL + '/icon-512.png',
        'servesCuisine': ['Mexican', 'Tex-Mex'],
        'priceRange': '$$',
        'address': {'@type': 'PostalAddress', 'streetAddress': STREET, 'addressLocality': CITY,
                    'addressRegion': REGION, 'postalCode': ZIP, 'addressCountry': 'US'},
        'hasMenu': SITE_URL + '/menu.html',
        'acceptsReservations': False,
        'sameAs': [FACEBOOK, DOORDASH],
        # TODO when confirmed: 'telephone', 'openingHoursSpecification', 'geo'
    }
    if extra:
        d.update(extra)
    return d

# ---------------------------------------------------------------- menu page
def esc(s):
    return html.escape(s, quote=False)

def tags_html(tags):
    return ''.join(' <span class="tag%s">%s</span>' % (' hot' if t == HOT else '', t) for t in tags or [])

def price_badge(p, cls):
    if p:
        return '<div class="stk %s" aria-label="Price %s">%s</div>' % (cls, p, p)
    return '<div class="stk %s tbd">[PRICE]</div>' % cls

def item_attrs(it):
    kw = it.get('kw', '')
    return ' data-item' + (' data-keywords="%s"' % html.escape(kw) if kw else '')

def render_feat(it):
    cls = ' class="%s"' % it['imgcls'] if it.get('imgcls') else ''
    return ('<article class="m-feat slat"%s><img%s src="assets/img/%s.webp" alt="%s" loading="lazy">%s'
            '<h3 class="bowl">%s</h3><p><span>%s</span>%s</p></article>') % (
        item_attrs(it), cls, it['img'], html.escape(it['alt']), price_badge(it.get('price'), 'm-price'),
        esc(it['name']), esc(it['desc']), tags_html(it.get('tags')))

def render_card(it):
    return ('<article class="d-card slat"%s><img src="assets/img/%s.webp" alt="%s" loading="lazy">%s'
            '<h3 class="bowl">%s</h3><p><span>%s</span>%s</p></article>') % (
        item_attrs(it), it['img'], html.escape(it['alt']), price_badge(it.get('price'), 'd-price'),
        esc(it['name']), esc(it['desc']), tags_html(it.get('tags')))

def render_row(it):
    p = it.get('price')
    pr = '<span class="pr">%s</span>' % p if p else '<span class="pr tbd">[PRICE]</span>'
    return '<article class="m-item"%s><h3 class="bowl">%s</h3>%s<p><span>%s</span>%s</p></article>' % (
        item_attrs(it), esc(it['name']), pr, esc(it['desc']), tags_html(it.get('tags')))

def render_section(sid, title, items):
    out, cards, rows = [], [], []
    for it in items:
        if it.get('feature'):
            out.append(render_feat(it))
        elif it.get('img'):
            cards.append(render_card(it))
        else:
            rows.append(render_row(it))
    if cards:
        out.append('<div class="d-grid">\n' + '\n'.join(cards) + '\n</div>')
    if rows:
        out.append('<div class="m-rows">\n' + '\n'.join(rows) + '\n</div>')
    n = len(items)
    word = 'drinks' if sid == 'drinks' else 'dishes'
    return ('<section class="m-sec" id="%s" aria-labelledby="h-%s">\n<div class="m-sechead"><h2 class="m-h2 bowl" id="h-%s">%s</h2>'
            '<span class="m-count">%d %s</span></div>\n%s\n</section>') % (sid, sid, sid, title, n, word, '\n'.join(out))

def menu_schema():
    secs = []
    for sid, title, items in MENU:
        mi = []
        for it in items:
            d = {'@type': 'MenuItem', 'name': it['name'], 'description': it['desc']}
            if it.get('price') and not it.get('est'):
                d['offers'] = {'@type': 'Offer', 'price': it['price'].lstrip('$'), 'priceCurrency': 'USD'}
            if it.get('img'):
                d['image'] = SITE_URL + '/assets/img/%s.webp' % it['img']
            diets = []
            if V in (it.get('tags') or []):
                diets.append('https://schema.org/VegetarianDiet')
            if GF in (it.get('tags') or []):
                diets.append('https://schema.org/GlutenFreeDiet')
            if diets:
                d['suitableForDiet'] = diets
            mi.append(d)
        secs.append({'@type': 'MenuSection', 'name': title, 'hasMenuItem': mi})
    return {
        '@context': 'https://schema.org',
        '@graph': [
            restaurant_schema(),
            {'@type': 'Menu', '@id': SITE_URL + '/menu.html#menu', 'name': 'El Machete menu',
             'inLanguage': 'en', 'hasMenuSection': secs},
        ],
    }

def build_menu():
    chips = ''.join('<a class="m-chip%s" href="#%s">%s<small>%d</small></a>' % (' on' if i == 0 else '', sid, t, len(items))
                    for i, (sid, t, items) in enumerate(MENU))
    sections = '\n'.join(render_section(*s) for s in MENU)
    page = head('Menu · El Machete Mexican Bar & Grill · Dandridge, TN',
                'El Machete menu in Dandridge, TN: sizzling fajitas, street tacos, birria, burritos, enchiladas, seafood and margaritas.',
                'menu', '/menu.html', menu_schema())
    page += banner()
    page += f'''<header class="m-bar slat">
<a href="index.html" aria-label="El Machete home"><img class="m-logo" src="assets/img/logo-sticker.webp" alt="El Machete Mexican Bar &amp; Grill" width="206" height="42"></a>
<nav class="m-links" aria-label="Main"><a href="index.html">Home</a><a class="cur" href="menu.html" aria-current="page">Menu</a><a href="#drinks">Drinks</a><a href="index.html#visit">Visit</a><a href="{DOORDASH}" {EXT}>Order online</a></nav>
<a class="m-callpill" href="#call" data-call>{icon(I_PHONE, 18, 2.2)}Call to order</a>
<div class="m-acts">
<a class="ibtn ibtn-c" href="#call" data-call aria-label="Call El Machete">{icon(I_PHONE, 20, 2.2)}</a>
<button class="ibtn ibtn-o" type="button" data-open-drawer aria-controls="drawer" aria-expanded="false" aria-label="Open menu">{icon(I_BURGER, 22, 2.2)}</button>
</div>
</header>
<div class="m-head">
<h1 class="m-h1 bowl">Menu</h1>
<div class="stk m-note">Sample dishes &amp; estimated prices. Full menu soon</div>
<p>Mexican food in {CITY}, {REGION}. Call {PHONE} to order for pickup, or get delivery on <a href="{DOORDASH}" {EXT}>DoorDash</a>.</p>
</div>
<div class="m-wrap" id="main">
<aside class="m-side">
<div class="m-search" role="search"><label class="sr" for="menu-search">Search the menu</label>{icon(I_SEARCH, 18, 2.4)}<input id="menu-search" type="search" placeholder="Search: tacos, shrimp, spicy…" autocomplete="off" enterkeyhint="search"><button class="m-clear" type="button" aria-label="Clear search" hidden>{icon(I_X, 16, 2.6)}</button></div>
<nav class="m-chips" aria-label="Menu sections">{chips}</nav>
<p class="m-legend"><span><span class="tag">V</span> Vegetarian</span><span><span class="tag">GF</span> Can be made gluten-free</span><span><span class="tag hot">HOT</span> Spicy</span></p>
<p class="sr" id="search-status" role="status" aria-live="polite"></p>
</aside>
<main class="m-main">
<div class="m-empty" hidden><b>Nothing for “<q></q>”</b>Try another word, like <button type="button" class="tag" data-search="taco">taco</button> or <button type="button" class="tag" data-search="shrimp">shrimp</button>, or call {PHONE} and ask.</div>
{sections}
<section class="m-party" id="order">
<img src="assets/img/salsa.webp" alt="" loading="lazy">
<div><h2 class="bowl">Feeding a crowd?</h2><p>Call ahead for big orders and parties. We'll have it hot and ready.</p></div>
<div class="btns"><a class="btn btn-p" href="#call" data-call>Call {PHONE}</a></div>
</section>
</main>
</div>
'''
    page += footer()
    page += dock(f'<a href="{DOORDASH}" {EXT}>{icon(I_BAG)}Delivery</a>')
    page += drawer()
    page += tail(['site', 'menu'])
    return page

# ---------------------------------------------------------------- homepage
def build_home():
    schema = restaurant_schema({'description': 'Mexican bar and grill in Dandridge, TN: sizzling fajitas, tacos, burritos and margaritas.'})
    page = head('El Machete Mexican Bar & Grill · Dandridge, TN',
                'Mexican bar & grill at 211 Milestone Commons in Dandridge, TN. Sizzling fajitas, tacos and cold margaritas. Dine in, call for pickup, or get DoorDash delivery.',
                'home', '/', schema)
    page += banner()
    card = lambda img, alt, price, name, desc, cls='': (
        '<a class="s-card slat" href="menu.html"><img%s src="assets/img/%s.webp" alt="%s" loading="lazy">%s<h3>%s</h3><p>%s</p></a>' % (
            ' class="%s"' % cls if cls else '', img, alt,
            ('<div class="stk s-price">%s</div>' % price) if price else '<div class="stk s-price tbd">[PRICE]</div>', name, desc))
    page += f'''<header class="s-hero slat">
<div class="s-nav">
<a class="s-chip" href="#visit"><span class="s-dot"></span>Open today · [HOURS]</a>
<nav class="s-links" aria-label="Main"><a href="menu.html">Menu</a><a href="#drinks">Drinks</a><a href="#visit">Visit</a><a href="{DOORDASH}" {EXT}>Order online</a></nav>
<a class="s-callpill" href="#call" data-call>{icon(I_PHONE, 18, 2.2)}Call to order</a>
<button class="s-burger" type="button" data-open-drawer aria-controls="drawer" aria-expanded="false" aria-label="Open menu">{icon(I_BURGER, 22, 2.4)}</button>
</div>
<img class="s-skillet" src="assets/img/skillet.webp" alt="Sizzling fajita skillet with steak, chicken and shrimp" width="1400" height="910" fetchpriority="high">
<img class="s-lime" src="assets/img/lime-wedge.webp" alt="" width="180" height="121">
<div class="s-stack">
<img class="s-hotchile" src="assets/img/chiles.webp" alt="" width="246" height="226">
<img class="s-logo" src="assets/img/logo-sticker.webp" alt="{html.escape(NAME)}" width="1200" height="245">
<img class="s-avo" src="assets/img/avocado.webp" alt="" width="250" height="195">
<div class="stk s-teq" aria-hidden="true">¡Buen provecho!</div>
<div class="stk s-pin" aria-hidden="true">Dandridge, TN</div>
</div>
</header>
<main id="main">
<section class="s-intro">
<h1 class="s-h1">Hot fajitas. <span class="s-hl">Cold margaritas.</span></h1>
<p class="s-sub">Mexican bar &amp; grill at 211 Milestone Commons, Dandridge, TN. Come in, call ahead, or order for pickup.</p>
<div class="s-ctas">
<a class="btn btn-p" href="#call" data-call>{icon(I_PHONE, 18, 2.2)}Call to order</a>
<a class="btn btn-o" href="menu.html">See the menu</a>
<a class="btn btn-o" href="{MAPS}" {EXT}>Directions</a>
</div>
</section>
<section class="s-fav" id="favorites" aria-labelledby="h-fav">
<div class="s-favhead"><h2 class="s-h2" id="h-fav">Most ordered</h2><a class="s-more" href="menu.html">Full menu</a></div>
<div class="s-row">
{card('steak', 'Grilled steak', '$17', 'Carne Asada', 'Grilled steak plate')}
{card('shrimp-bowl', 'Shrimp and rice in a blue bowl', '$15', 'Shrimp &amp; Rice', 'Sautéed shrimp, peppers, onions', 'dish-tall')}
{card('chips-basket', 'Basket of tortilla chips', '$4', 'Chips &amp; Salsa', 'House salsa in a molcajete')}
{card('chicken', 'Grilled chicken breast', '$14', 'Pollo Asado', 'Grilled chicken plate')}
</div>
<p class="s-hint" aria-hidden="true">Swipe for more →</p>
</section>
<section class="s-how" id="order" aria-labelledby="h-how">
<h2 class="s-h2" id="h-how">How do you want it?</h2>
<div class="s-howgrid">
<a class="s-opt" href="#visit"><span class="stk s-ico">{icon(I_DINE, 24, 2.2)}</span><span><b>Dine in</b><span class="t">Grab a booth at Milestone Commons</span></span></a>
<a class="s-opt" href="#call" data-call><span class="stk s-ico">{icon(I_PHONE, 24, 2.2)}</span><span><b>Pickup</b><span class="t">Call {PHONE} and we'll have it ready</span></span></a>
<a class="s-opt" href="{DOORDASH}" {EXT}><span class="stk s-ico">{icon(I_BAG, 24, 2.2)}</span><span><b>Delivery</b><span class="t">Order through DoorDash</span></span></a>
</div>
</section>
<section class="s-bar slat" id="drinks" aria-labelledby="h-drinks">
<img class="s-barlime" src="assets/img/lime-wedge.webp" alt="" loading="lazy">
<h2 class="s-neon" id="h-drinks">It's tequila time</h2>
<p>Margaritas and cold beer at the bar. {ph('[DRINK SPECIALS]')}</p>
<a class="btn btn-c" href="menu.html#drinks">See the drinks</a>
<img class="s-barsalt" src="assets/img/salt-bowl.webp" alt="" loading="lazy">
</section>
<section class="s-rev" aria-labelledby="h-rev">
<div class="s-favhead"><h2 class="s-h2" id="h-rev">Word around Dandridge</h2></div>
<div class="s-revrow">
<figure class="s-quote"><span class="s-qm" aria-hidden="true">“</span><blockquote>[A real Google review, quoted with permission]</blockquote><figcaption>[FIRST NAME] · Google</figcaption></figure>
<figure class="s-quote"><span class="s-qm" aria-hidden="true">“</span><blockquote>[A second review, ideally about a specific dish]</blockquote><figcaption>[FIRST NAME] · Google</figcaption></figure>
<figure class="s-quote"><span class="s-qm" aria-hidden="true">“</span><blockquote>[A third review, ideally about the service or the bar]</blockquote><figcaption>[FIRST NAME] · Google</figcaption></figure>
</div>
</section>
<section class="s-visit" id="visit" aria-labelledby="h-visit">
<div class="s-vcard">
<div class="stk s-vtag" aria-hidden="true">Milestone Commons</div>
<h2 class="s-h2" id="h-visit">Find us</h2>
<div class="s-vrow">{icon(I_PIN)}<address style="font-style:normal">{STREET}<br>{CITY}, {REGION} {ZIP}</address></div>
<div class="s-vrow">{icon(I_CLOCK)}<span>Open today · {HOURS}</span></div>
<dl class="s-hours"><dt data-days="1,2,3,4">Mon–Thu</dt><dd>{HOURS}</dd><dt data-days="5,6">Fri–Sat</dt><dd>{HOURS}</dd><dt data-days="0">Sunday</dt><dd>{HOURS}</dd></dl>
<div class="s-vbtns"><a class="btn btn-p" href="{MAPS}" {EXT}>Directions</a><a class="btn btn-o" href="#call" data-call>Call</a></div>
<img class="s-salsa" src="assets/img/salsa.webp" alt="" loading="lazy">
</div>
<div class="s-store">Storefront photo coming soon</div>
</section>
</main>
'''
    page += footer()
    page += dock(f'<a href="menu.html">{icon(I_MENU)}Menu</a>')
    page += drawer()
    page += tail(['site'])
    return page

if __name__ == '__main__':
    for name, fn in [('index.html', build_home), ('menu.html', build_menu)]:
        with open(os.path.join(ROOT, name), 'w') as f:
            f.write(fn())
        print('wrote', name)

#!/usr/bin/env python3
"""Build index.html, contact/, apps/<id>/index.html and sitemap.xml from data/apps.json.

Edit data/apps.json, refresh pictures with tools/make_shots.py, then run: python3 tools/build.py
`links` holds only pages that are live. `soon` lists platforms that are still in work.
`featured` apps are in the slideshow. `videos` are YouTube videos: id, title and tall (true for 9:16).
"""
import hashlib
import html
import json
from datetime import date
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
D = json.loads((ROOT / 'data/apps.json').read_text())
APPS = D['apps']
SITE = 'https://erdevirlabs.com'
T = D['texts']
e = lambda t: html.escape(str(t), quote=True)
ver = lambda f: f'/assets/{f}?v=' + hashlib.md5((ROOT / 'assets' / f).read_bytes()).hexdigest()[:8]
STORE = {'play': 'Google Play', 'msstore': 'Microsoft Store', 'web': 'Open in browser', 'github': 'Source on GitHub'}
SOON = {'android': 'Android', 'windows': 'Windows', 'ios': 'iPhone'}


def shots(a):
    return sorted((ROOT / 'shots' / a['id']).glob('*.webp')) if (ROOT / 'shots' / a['id']).exists() else []


def picture(a):
    s = shots(a)
    return (f'/shots/{a["id"]}/{s[0].name}', a['orient']) if s else (a['icon'], 'bare')


def join(items):
    return items[0] if len(items) == 1 else ', '.join(items[:-1]) + ' and ' + items[-1]


def soon(a, cls='soon'):
    return f'<p class="{cls}">In progress for {join([SOON[x] for x in a["soon"]])}.</p>' if a['soon'] else ''


def buttons(a, page=False):
    out, first = [], True
    for k, label in STORE.items():
        if k in a['links']:
            text = 'Get it from ' + label if k in ('play', 'msstore') else label
            ext = ' rel="noopener"' if a['links'][k].startswith('http') else ''
            out.append(f'<a class="btn{"" if first else " line"}" href="{e(a["links"][k])}"{ext}>{text}</a>')
            first = False
    if not page:
        out.append(f'<a class="btn line" href="/apps/{a["id"]}/">More about {e(a["name"])}</a>')
    return f'<div class="go">{"".join(out)}</div>' if out else ''


def css(a):
    c = a['colors']
    return {'--bg': c['bg'], '--ink': c['ink'], '--btn': c['btn'], '--btn-ink': c['btnInk']}


def style(a):
    return ';'.join(f'{k}:{v}' for k, v in css(a).items())


def head(title, desc, path, color, image):
    return f'''<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<meta name="theme-color" content="{color}">
<link rel="canonical" href="{SITE}{path}">
<meta property="og:title" content="{e(title)}">
<meta property="og:description" content="{e(desc)}">
<meta property="og:type" content="website">
<meta property="og:url" content="{SITE}{path}">
<meta property="og:image" content="{SITE}{image}">
<link rel="icon" href="/icons/studio.svg" type="image/svg+xml">
<link rel="preload" href="/assets/fonts/archivo-latin.woff2" as="font" type="font/woff2" crossorigin>
<link rel="stylesheet" href="{ver('site.css')}">'''


KINDS = [('game', 'Games'), ('tool', 'Everyday tools'), ('work', 'Work and making')]
KIND = {'game': 'Game', 'tool': 'Everyday tool', 'work': 'Work and making'}


def top(here=''):
    """The menu. The portfolio (repository soner-portfolio, src/App.jsx) shows the same one."""
    items = ''.join(f'<a href="{href}"{" aria-current=page" if here == href else ""}>{label}</a>'
                    for href, label in (('/', 'Apps'), (D['portfolio'], 'Portfolio'), ('/contact/', 'Contact')))
    return (f'<header class="top"><div class="wrap"><a class="brand" href="/"><img src="/icons/mark.svg" alt="" width="30" height="28">Erdevir <span>Labs</span></a>'
            f'<nav aria-label="Main">{items}</nav></div></header>')


def foot():
    lo = ''.join(f'<span>{e(x["name"])}: <a href="{e(x["privacy"])}">privacy</a>, <a href="{e(x["terms"])}">terms</a></span>' for x in D['legalOnly'])
    return (f'<footer class="foot wrap"><span>© {date.today().year} Erdevir Labs</span><a href="mailto:{D["email"]}">{D["email"]}</a>'
            f'<a href="/contact/privacy.html">Privacy</a><a href="{e(D["playDeveloper"])}">Google Play page</a><a href="{e(D["github"])}">GitHub</a>{lo}</footer>')


def where(a):
    """Platforms with a live page, as shown on a card."""
    live = [v for k, v in (('play', 'Android'), ('msstore', 'Windows'), ('web', 'Browser')) if k in a['links']]
    if a['id'] in ('tezgah', 'parca_takip_erp', 'openscad_ai', 'stokapp') and 'Windows' not in live:
        live.append('Windows')
    if a['id'] == 'doomscroll':
        live.append('Android')
    return live


def screens(a, n=2):
    """Phone or window pictures that rise from the lower edge of a coloured area."""
    s = shots(a)[:1 if a['orient'] == 'wide' else n]
    if not s:
        return f'<img class="lone" src="{a["icon"]}" alt="" loading="lazy">'
    return ''.join(f'<img src="/shots/{a["id"]}/{x.name}" alt="{e(a["name"])} on screen" loading="lazy">' for x in s)


def slide(a, i):
    video = f'<a class="btn line" href="/apps/{a["id"]}/#videos">Watch the video</a>' if a.get('videos') else ''
    pics = screens(a) if i == 0 else screens(a).replace(' src=', ' data-src=')
    return (f'<article class="slide{" on" if i == 0 else ""}" id="slide-{a["id"]}" style="{style(a)}" aria-label="{e(a["name"])}">'
            f'<div class="say"><img class="ico" src="{a["icon"]}" alt="" width="72" height="72"><h2>{e(a["name"])}</h2><p>{e(a["line"])}</p>'
            f'<div class="go"><a class="btn" href="/apps/{a["id"]}/">See {e(a["name"])}</a>{video}</div></div>'
            f'<div class="pics {a["orient"]}">{pics.replace(chr(32) + "loading=" + chr(34) + "lazy" + chr(34), "")}</div></article>')


def card(a):
    f = [a['kind']] + [x.lower() for x in where(a)] + (['open'] if 'github' in a['links'] else [])
    live = where(a)
    state = ', '.join(live) if live else f'In progress for {join([SOON[x] for x in a["soon"]])}' if a['soon'] else ''
    words = ' '.join([a['name'], KIND[a['kind']], a['line'], a['text'], *a['points'], state])
    return (f'<li class="card" data-f="{" ".join(f)}" data-s="{e(words)}"><a href="/apps/{a["id"]}/" style="{style(a)}">'
            f'<span class="cover {a["orient"]}{"" if shots(a) else " bare"}">{screens(a, 1).replace(e(a["name"]) + " on screen", "")}{"<i>Video</i>" if a.get("videos") else ""}</span>'
            f'<img class="ico" src="{a["icon"]}" alt="" width="56" height="56" loading="lazy"><span class="name"><b>{e(a["name"])}</b>'
            f'<span class="ln">{e(a["line"])}</span><span class="os{"" if live else " no"}">{state}</span></span></a></li>')


def index():
    first = [a for a in APPS if a.get('featured')] or APPS[:5]
    desc = 'Games and everyday tools for phone and PC, made by Erdevir Labs. Watch each app, get it from Google Play or the Microsoft Store, and ask a question.'
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'Organization', 'name': D['studio'], 'url': SITE, 'email': D['email'], 'sameAs': [D['github'], D['playDeveloper']]})
    tabs = ''.join(f'<button type="button" aria-label="Show {e(a["name"])}" aria-controls="slide-{a["id"]}"{" aria-current=true" if i == 0 else ""}><img src="{a["icon"]}" alt="" width="40" height="40"></button>' for i, a in enumerate(first))
    filt = [('all', 'Everything'), ('game', 'Games'), ('tool', 'Everyday tools'), ('work', 'Work and making'), ('android', 'Android'), ('windows', 'Windows'), ('open', 'Open source')]
    fb = ''.join(f'<button type="button" data-k="{k}" aria-pressed="{str(k == "all").lower()}">{v}</button>' for k, v in filt)
    shelves = ''.join(f'<section class="shelf" id="{k}s"><h2>{v}</h2><ul class="grid">{"".join(card(a) for a in APPS if a["kind"] == k)}</ul></section>' for k, v in KINDS if any(a['kind'] == k for a in APPS))
    return f'''{head('Erdevir Labs: games and tools for phone and PC', desc, '/', '#111b26', '/icons/cover.png')}
<script type="application/ld+json">{ld}</script>
</head>
<body>
<a class="skip" href="#apps">Skip to all apps</a>
{top('/')}
<section class="hero stage" style="{style(first[0])}" aria-roledescription="carousel" aria-label="Featured apps">
<div class="slides wrap">{''.join(slide(a, i) for i, a in enumerate(first))}</div>
<div class="ctrl" hidden><div class="wrap"><div class="tabs">{tabs}</div><button type="button" class="hold">Pause</button></div></div>
</section>
<main class="wrap" id="apps">
<h1 class="intro">{e(T["intro"])}</h1>
<form class="find" action="/" role="search"><label class="skip" for="q">Search apps</label>
<input id="q" name="q" type="search" placeholder="Search {len(APPS)} apps and games" autocomplete="off" enterkeyhint="search"></form>
<div class="filter" role="group" aria-label="Show">{fb}</div>
<p id="count" class="count" role="status"></p>
{shelves}
</main>
<section class="who" id="studio">
<div class="wrap">
<div class="text">
<h2 class="big">{e(T["studioTitle"])}</h2>
{chr(10).join("<p>" + e(p) + "</p>" for p in T["studio"])}
<p><a href="{e(D['portfolio'])}">Soner’s portfolio and CV</a></p>
</div>
<div class="text" id="contact">
<h2 class="big">{e(T["contactTitle"])}</h2>
<p>{e(T["contact"])}</p>
<a class="btn" href="/contact/">Ask a question</a>
</div>
</div>
</section>
{foot()}
<script src="{ver('site.js')}" defer></script>
</body>
</html>
'''


def video(v, a, big=False):
    t = f'{a["name"]}: {v["title"]}'
    size = 'maxresdefault' if big or v['tall'] else 'hq720'
    return (f'<a class="vid {"tall" if v["tall"] else "wide"}" href="https://www.youtube.com/watch?v={v["id"]}" data-v="{v["id"]}" data-t="{e(t)}" rel="noopener">'
            f'<img src="https://i.ytimg.com/vi/{v["id"]}/{size}.jpg" alt="" {"" if big else "loading=lazy "}referrerpolicy="no-referrer"><span>{e(v["title"])}</span></a>')


def page(a):
    pic, orient = picture(a)
    s = shots(a)
    vids = a.get('videos') or []
    lead = next((v for v in vids if not v['tall']), None)
    rest = [v for v in vids if v is not lead]
    if lead:
        side = f'<div class="film" id="videos">{video(lead, a, True)}</div>'
    elif s:
        side = f'<div class="{orient}"><div class="screen"><img src="{pic}" alt="{e(a["name"])} on screen"></div></div>'
    else:
        side = ''
    strip = ''.join(f'<img src="/shots/{a["id"]}/{x.name}" alt="{e(a["name"])} screenshot {i}" loading="lazy">' for i, x in enumerate(s, 1))
    films = (f'<section class="block wrap"{"" if lead else " id=videos"}><h2>{"More videos" if lead else "Videos"}</h2><div class="films">{"".join(video(v, a) for v in rest)}</div></section>' if rest else '')
    live = where(a)
    facts = [('Type', KIND[a['kind']])] + ([('Available for', ', '.join(live))] if live else []) + ([('In progress for', join([SOON[x] for x in a['soon']]))] if a['soon'] else [])
    legal = ', '.join(f'<a href="{e(a["links"][k])}">{v}</a>' for k, v in (('privacy', 'Privacy policy'), ('terms', 'Terms'), ('support', 'Support')) if k in a['links'])
    table = ''.join(f'<div><dt>{k}</dt><dd>{e(v)}</dd></div>' for k, v in facts) + (f'<div><dt>Legal</dt><dd>{legal}</dd></div>' if legal else '') + f'<div><dt>Questions</dt><dd><a href="/contact/?about={a["id"]}">Ask about {e(a["name"])}</a></dd></div>'
    at = APPS.index(a)
    near = [x for x in APPS[at + 1:] + APPS[:at] if x['kind'] == a['kind']][:4]
    more = f'<section class="block wrap"><h2>{"More games" if a["kind"] == "game" else "More tools"}</h2><ul class="grid">{"".join(card(x) for x in near)}</ul></section>' if near else ''
    c = a['colors']
    osn = ', '.join([n for n, k in (('Android', 'play'), ('Windows', 'msstore')) if k in a['links']] or [SOON[x] for x in a['soon']] or ['Windows'])
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'SoftwareApplication', 'name': a['name'], 'description': a['text'], 'operatingSystem': osn,
                     'applicationCategory': {'game': 'GameApplication', 'tool': 'UtilitiesApplication', 'work': 'BusinessApplication'}[a['kind']],
                     'image': SITE + a['icon'], 'author': {'@type': 'Organization', 'name': D['studio']}}, ensure_ascii=False)
    return f'''{head(f'{a["name"]} by Erdevir Labs', a['line'] + ' ' + a['text'], f'/apps/{a["id"]}/', '#111b26', a['icon'])}
<script type="application/ld+json">{ld}</script>
</head>
<body>
{top()}
<div class="stage" style="{style(a)}">
<main class="lead wrap {'film-lead' if lead else orient}">
<div><img class="ico" src="{a['icon']}" alt="" width="88" height="88">
<h1>{e(a['name'])}</h1><p class="line">{e(a['line'])}</p>{buttons(a, True)}{soon(a)}</div>
{side}
</main>
</div>
{f'<div class="strip {"w" if orient == "wide" else ""}" tabindex="0" role="region" aria-label="Screenshots">{strip}</div>' if len(s) > 1 else ''}
<section class="facts wrap"><div><h2>About {e(a['name'])}</h2><p class="txt">{e(a['text'])}</p><ul>{''.join(f'<li>{e(p)}</li>' for p in a['points'])}</ul></div><dl>{table}</dl></section>
{films}
{more}
{foot()}
<script src="{ver('site.js')}" defer></script>
</body>
</html>
'''


def contact():
    opts = ''.join(f'<optgroup label="{v}">' + ''.join(f'<option value="{a["id"]}">{e(a["name"])}</option>' for a in APPS if a['kind'] == k) + '</optgroup>' for k, v in KINDS)
    return f'''{head('Contact Erdevir Labs', 'Ask Erdevir Labs a question about an app, a purchase or a project. The answer comes by e-mail.', '/contact/', '#111b26', '/icons/cover.png')}
</head>
<body>
{top('/contact/')}
<main class="ask wrap">
<div><h1>{e(T["contactTitle"])}</h1><p class="txt">{e(T["contact"])}</p>
<p>You can also write to <a href="mailto:{D['email']}">{D['email']}</a>.</p></div>
<form id="ask" action="/api/contact" method="post">
<label>Your name<input name="name" autocomplete="name" maxlength="80" required></label>
<label>Your e-mail<input name="email" type="email" autocomplete="email" maxlength="160" required><small>The answer goes to this address.</small></label>
<label>What is it about?<select name="about"><option value="general">A general question</option><option value="portfolio">Portfolio, work or a project</option>{opts}</select></label>
<label>Your question<textarea name="message" rows="8" minlength="10" maxlength="5000" required></textarea></label>
<label class="skip" aria-hidden="true">Leave this empty<input name="website" tabindex="-1" autocomplete="off"></label>
<button class="btn" type="submit">Send question</button>
<p class="note" role="status"></p>
<p class="fineprint">Your name, address and question are used only to answer you. The copy on the server is deleted after 90 days. Our answer is sent through Resend, which keeps it for 30 days. <a href="/contact/privacy.html">Privacy on this website</a></p>
</form>
</main>
{foot()}
<script src="{ver('site.js')}" defer></script>
</body>
</html>
'''


def sent():
    return f'''{head('Question sent', 'Your question was sent to Erdevir Labs.', '/contact/sent.html', '#111b26', '/icons/cover.png')}
<meta name="robots" content="noindex">
</head>
<body>
{top('/contact/')}
<main class="ask wrap"><div><h1>Your question was sent</h1><p class="txt">The answer comes by e-mail.</p><p><a href="/">Back to the apps</a></p></div></main>
{foot()}
</body>
</html>
'''


def site_privacy():
    return f'''{head('Privacy on this website', 'What erdevirlabs.com does with your data.', '/contact/privacy.html', '#111b26', '/icons/cover.png')}
</head>
<body>
{top('/contact/')}
<main class="read wrap"><h1>Privacy on this website</h1>
<p>This page is about the website erdevirlabs.com. Each app has its own privacy policy, linked on the page of the app.</p>
<h2>Questions you send</h2>
<p>The contact form asks for your name, your e-mail address, the subject and your question. They are used only to answer you. The message is stored on our own server and sent to our mailbox through Cloudflare, and the mailbox is at Google (Gmail). The copy on the server is deleted after 90 days. To have the e-mail deleted too, write to <a href="mailto:{D['email']}">{D['email']}</a>.</p>
<h2>Videos</h2>
<p>The videos are on YouTube. Their preview pictures are loaded from YouTube, so Google receives your IP address on pages that have a video. The player itself loads only after you press play, and then the privacy policy of Google applies.</p>
<h2>Visits</h2>
<p>We set no advertising or tracking cookies. The site is delivered by Cloudflare, which handles your IP address to send you the pages and to block attacks. The form uses your IP address for up to one hour to stop spam.</p>
</main>
{foot()}
</body>
</html>
'''


# The site moved to its own domain. GitHub Pages still serves a copy: installed apps
# and old store records open it, so every page there forwards to the same path here.
MOVED = ("<script>if(location.hostname==='serdevir91.github.io')location.replace('" + SITE
         + "'+location.pathname+location.search+location.hash)</script>")


def add_redirect():
    for p in ROOT.rglob('*.html'):
        t = p.read_text()
        if "location.hostname==='serdevir91.github.io'" not in t and '<head>' in t:
            p.write_text(t.replace('<head>', '<head>' + MOVED, 1))


if __name__ == '__main__':
    (ROOT / 'index.html').write_text(index())
    for a in APPS:
        p = ROOT / 'apps' / a['id'] / 'index.html'
        p.parent.mkdir(parents=True, exist_ok=True)
        p.write_text(page(a))
    (ROOT / 'contact').mkdir(exist_ok=True)
    (ROOT / 'contact/index.html').write_text(contact())
    (ROOT / 'contact/sent.html').write_text(sent())
    (ROOT / 'contact/privacy.html').write_text(site_privacy())
    urls = ['/', '/contact/'] + [f'/apps/{a["id"]}/' for a in APPS]
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + ''.join(f'<url><loc>{SITE}{u}</loc></url>\n' for u in urls) + '</urlset>\n')
    print(len(APPS), 'apps')
    add_redirect()

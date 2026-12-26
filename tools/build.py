#!/usr/bin/env python3
"""Build index.html, apps/<id>/index.html and sitemap.xml from data/apps.json.

Edit data/apps.json, refresh pictures with tools/make_shots.py, then run: python3 tools/build.py
`links` holds only pages that are live. `soon` lists platforms that are still in work.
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


def about(a):
    return f'<h2>{e(a["name"])}</h2><p>{e(a["line"])}</p>{buttons(a)}{soon(a)}'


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


def top():
    return ('<header class="top wrap"><a class="brand" href="/">Erdevir Labs</a><nav aria-label="Main">'
            '<a href="/#apps">All apps</a><a href="/#studio">Studio</a><a href="/#contact">Contact</a></nav></header>')


def foot():
    lo = ''.join(f'<span>{e(x["name"])}: <a href="{e(x["privacy"])}">privacy</a>, <a href="{e(x["terms"])}">terms</a></span>' for x in D['legalOnly'])
    return (f'<footer class="foot wrap"><span>© {date.today().year} Erdevir Labs</span>'
            f'<a href="{e(D["playDeveloper"])}">Google Play page</a><a href="{e(D["github"])}">GitHub</a>{lo}</footer>')


def row(a):
    f = [a['kind']] + [p for p, k in (('android', 'play'), ('windows', 'msstore'), ('open', 'github')) if k in a['links']]
    if a['id'] in ('tezgah', 'parca_takip_erp', 'openscad_ai', 'stokapp') and 'windows' not in f: f.append('windows')
    if a['id'] == 'doomscroll': f.append('android')
    get = ''.join(f'<a href="{e(a["links"][k])}">{v.replace("Source on ", "").replace("Open in browser", "Browser")}</a>' for k, v in STORE.items() if k in a['links'])
    get = get or (f'<span>In progress for {join([SOON[x] for x in a["soon"]])}</span>' if a['soon'] else '')
    fine = ''.join(f'<a href="{e(a["links"][k])}">{k.capitalize()}</a>' for k in ('privacy', 'terms', 'support') if k in a['links'])
    return (f'<li class="row" data-f="{" ".join(f)}"><img src="{a["icon"]}" alt="" width="56" height="56" loading="lazy">'
            f'<div><h3><a href="/apps/{a["id"]}/">{e(a["name"])}</a></h3><p>{e(a["line"])}</p></div>'
            f'<div class="get">{get}</div><div class="fine">{fine}</div></li>')


def index():
    first = next((a for a in APPS if a['id'] == 'supzip'), APPS[0])
    pic, orient = picture(first)
    names = ''.join(f'<li><a href="/apps/{a["id"]}/"{" aria-current=true" if a is first else ""}>{e(a["name"]).replace(" ", "&nbsp;") if len(a["name"]) < 16 else e(a["name"])}</a></li>' for a in APPS)
    data = [dict(id=a['id'], c=css(a), s=picture(a)[0], o=picture(a)[1], alt=f'{a["name"]} on screen') for a in APPS]
    temps = ''.join(f'<template id="t-{a["id"]}">{about(a)}</template>' for a in APPS)
    filt = [('all', 'Everything'), ('game', 'Games'), ('tool', 'Everyday tools'), ('work', 'Work and making'), ('android', 'Android'), ('windows', 'Windows'), ('open', 'Open source')]
    fb = ''.join(f'<button type="button" data-k="{k}" aria-pressed="{str(k == "all").lower()}">{v}</button>' for k, v in filt)
    desc = 'Games and everyday tools for phone and PC, made by Erdevir Labs. See each app, get it from Google Play or the Microsoft Store, and read its privacy policy.'
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'Organization', 'name': D['studio'], 'url': SITE, 'email': D['email'], 'sameAs': [D['github'], D['playDeveloper']]})
    return f'''{head('Erdevir Labs: games and tools for phone and PC', desc, '/', first['colors']['bg'], '/icons/supzip.png')}
<script type="application/ld+json">{ld}</script>
</head>
<body>
<a class="skip" href="#apps">Skip to all apps</a>
<div class="stage" style="{style(first)}">
{top()}
<main class="pick wrap">
<div>
<h1 class="intro">{e(T["intro"])}</h1>
<ul class="names">{names}</ul>
</div>
<div class="show"><div class="card {orient}"><div class="screen"><img src="{pic}" alt="{e(first['name'])} on screen"></div><div class="about" aria-live="polite">{about(first)}</div></div></div>
</main>
</div>
<section class="list wrap" id="apps">
<h2 class="big">Find an app</h2>
<div class="filter" role="group" aria-label="Show">{fb}</div>
<p id="count" class="skip" role="status"></p>
<ul class="rows">{''.join(row(a) for a in APPS)}</ul>
</section>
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
<a class="mail" href="mailto:{D['email']}">{D['email']}</a>
</div>
</div>
</section>
{foot()}
<script type="application/json" id="apps-data">{json.dumps(data, ensure_ascii=False)}</script>
{temps}
<script src="{ver('site.js')}" defer></script>
</body>
</html>
'''.replace('id="apps-data"', 'id="appdata"')


def page(a):
    pic, orient = picture(a)
    s = shots(a)
    strip = ''.join(f'<img src="/shots/{a["id"]}/{x.name}" alt="{e(a["name"])} screenshot {i}" loading="lazy">' for i, x in enumerate(s, 1))
    legal = ''.join(f'<a href="{e(a["links"][k])}">{v}</a>' for k, v in (('privacy', 'Privacy policy'), ('terms', 'Terms'), ('support', 'Support')) if k in a['links'])
    c = a['colors']
    osn = ', '.join([n for n, k in (('Android', 'play'), ('Windows', 'msstore')) if k in a['links']] or [SOON[x] for x in a['soon']] or ['Windows'])
    ld = json.dumps({'@context': 'https://schema.org', '@type': 'SoftwareApplication', 'name': a['name'], 'description': a['text'], 'operatingSystem': osn,
                     'applicationCategory': {'game': 'GameApplication', 'tool': 'UtilitiesApplication', 'work': 'BusinessApplication'}[a['kind']],
                     'image': SITE + a['icon'], 'author': {'@type': 'Organization', 'name': D['studio']}}, ensure_ascii=False)
    return f'''{head(f'{a["name"]} by Erdevir Labs', a['line'] + ' ' + a['text'], f'/apps/{a["id"]}/', c['bg'], a['icon'])}
<script type="application/ld+json">{ld}</script>
</head>
<body>
<div class="stage" style="{style(a)}">
{top()}
<main class="lead wrap {orient}">
<div><img class="ico" src="{a['icon']}" alt="" width="88" height="88">
<h1>{e(a['name'])}</h1><p class="line">{e(a['line'])}</p>{buttons(a, True)}{soon(a)}</div>
{f'<div class="{orient}"><div class="screen"><img src="{pic}" alt="{e(a["name"])} on screen"></div></div>' if s else ''}
</main>
</div>
<section class="facts wrap"><p class="txt">{e(a['text'])}</p><ul>{''.join(f'<li>{e(p)}</li>' for p in a['points'])}</ul></section>
{f'<div class="strip {"w" if orient == "wide" else ""}" tabindex="0" role="region" aria-label="Screenshots">{strip}</div>' if len(s) > 1 else ''}
<div class="more wrap">{legal}<a href="mailto:{D['email']}?subject={e(a['name'].replace(' ', '%20'))}">Ask about {e(a['name'])}</a><a href="/#apps">All apps</a></div>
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
    urls = ['/'] + [f'/apps/{a["id"]}/' for a in APPS]
    (ROOT / 'sitemap.xml').write_text('<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n'
                                      + ''.join(f'<url><loc>{SITE}{u}</loc></url>\n' for u in urls) + '</urlset>\n')
    print(len(APPS), 'apps')
    add_redirect()

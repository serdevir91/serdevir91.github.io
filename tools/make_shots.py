#!/usr/bin/env python3
"""Refresh /shots and /icons from the app folders in ~/Code. Usage: make_shots.py [app_id ...]"""
import sys
from pathlib import Path
from PIL import Image
ROOT = Path(__file__).resolve().parent.parent
C = Path.home() / 'Code'
SRC = {
 'supzip': ('supzip/store/raw', 'home space archive compress clean black'),
 'workout_tracker': ('Workout-Tracker/store/raw', 'active_workout exercise_detail home_schedule recovery programs personal_records'),
 'ezan_vakti': ('ezan_vakti_premium/store/raw', 'today_sky adhan_moment qibla_compass quran_mushaf day_guide'),
 'sneaky_rogue': ('sneaky_rogue/store/raw', 'hub boss_1 rogue_run boss_2 cards heroes'),
 'autoshare': ('autoshare/store/raw', 'beam radar queue drop webshare'),
 'markdown_keeper': ('markdown_keeper/store/raw', 'desk editor graph mind night'),
 'flappy_rogue': ('flappy_rogue/store/raw', 'menu boss_cinder run_verdant relic boss_tempest heroes'),
 'my_language_tracker': ('my_language_tracker/store/raw', 'today course lesson memory words'),
 'unbolt': ('unbolt_android/store/raw', 'mid workbench workshop gallery daily'),
 'ferrow': ('ferrow/store/raw', 'browse blocker home tabs panel'),
 'yansi': ('yansi/store/raw', 'home pair dark settings'),
 'blockgrove': ('blockgrove_android/store/raw', 'board grove play quests'),
 'mixmere': ('mixmere_android/store/raw', 'map game daily assist'),
 'wordloom': ('wordloom/store/raw_ios', '01_weave_light 02_home_light 03_finale_light 04_chapters_light 06_gallery_pureblack'),
 'castaway_isles': ('castaway_isles/store/raw_shots', '03_island 01_city 06_underground 04_zones'),
 'fastwell': ('fastwell/store/raw_ios', 'timer plans body stats'),
 'tillwise': ('tillwise/store/raw_ios', 'home review detail reports'),
 'stridemap': ('stridemap/store/raw_ios', '01_home 03_journeys 04_reveal 05_album 07_certificate'),
 'homespun': ('homespun/store/raw_ios', 'studio packs editor_style editor_checklist'),
 'wherelens': ('wherelens/store/raw_ios', 'round home result passport summary'),
 'doomscroll': ('doomscroll/store/raw', 'light mix profile search'),
}
ICON = {'castaway_isles': 'castaway_isles', 'ferrow': 'ferrow', 'yansi': 'yansi', 'doomscroll': 'doomscroll', 'roadster_challenge': 'RoadsterChallenge',
        'supzip': 'supzip', 'flappy_rogue': 'flappy_rogue', 'sneaky_rogue': 'sneaky_rogue'}
def save(src, dst, w):
    im = Image.open(src).convert('RGB'); im = im.resize((w, round(im.height * w / im.width)), Image.LANCZOS)
    dst.parent.mkdir(parents=True, exist_ok=True); im.save(dst, 'WEBP', quality=82, method=6)
only = set(sys.argv[1:])
for app, (folder, names) in SRC.items():
    if only and app not in only: continue
    for i, n in enumerate(names.split(), 1):
        f = C / folder / f'{n}.png'
        if f.exists(): save(f, ROOT / 'shots' / app / f'{i}.webp', 540)
        else: print('missing', f)
for app, folder in ICON.items():
    if only and app not in only: continue
    Image.open(C / folder / 'store/icon_512.png').convert('RGB').resize((256, 256), Image.LANCZOS).save(ROOT / 'icons' / f'{app}.png')

"""앱 아이콘(역 이름판 + あ)을 그려 icons/ 에 저장한다. GitHub Actions(icons.yml)가 실행."""
import glob, os
from PIL import Image, ImageDraw, ImageFont
fonts = sorted(glob.glob('/usr/share/fonts/**/NotoSansCJK-B*.tt[cf]', recursive=True)) or sorted(glob.glob('/usr/share/fonts/**/*CJK*.tt[cf]', recursive=True))
FONT = fonts[0]
os.makedirs('icons', exist_ok=True)
for n in (180, 192, 512):
    s = 4 * n
    im = Image.new('RGB', (s, s), '#e0401c'); d = ImageDraw.Draw(im)
    m, top, bot, bar = int(s * .17), int(s * .2), int(s * .72), int(s * .12)
    d.rounded_rectangle([m, top, s - m, bot], radius=int(s * .05), fill='#ffffff')
    d.rectangle([m, bot - bar, s - m, bot], fill='#1d3378')
    f = ImageFont.truetype(FONT, int(s * .34), index=0)
    bb = d.textbbox((0, 0), 'あ', font=f); w, h = bb[2] - bb[0], bb[3] - bb[1]
    cy = (top + bot - bar) // 2
    d.text(((s - w) // 2 - bb[0], cy - h // 2 - bb[1]), 'あ', font=f, fill='#15171c')
    for x in (int(s * .33), int(s * .63)):
        d.rectangle([x, bot, x + int(s * .04), int(s * .84)], fill='#9e2a12')
    im.resize((n, n), Image.LANCZOS).save(f'icons/icon-{n}.png', optimize=True)
print('ok', FONT)

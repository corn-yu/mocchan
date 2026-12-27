"""assets/icon.*: the character on a coloured tile, since a white one would vanish on a white title bar."""
import asyncio, os
from playwright.async_api import async_playwright
from PIL import Image
R = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
async def shot():
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=os.environ.get('CHROME', '/usr/bin/google-chrome'))
        g = await b.new_page(viewport={'width': 512, 'height': 512})
        js = open(R + '/ui/mochi.js').read()
        await g.set_content("<style>*{animation:none!important}.ln{fill:none;stroke:#4a3b3b;stroke-width:5;stroke-linecap:round}body{margin:0}.t{width:512px;height:512px;border-radius:112px;background:#7fb3cc;overflow:hidden}svg{width:600px;margin:18px 0 0 -44px;display:block}</style><body><div class=t></div><script>" + js + "\ndocument.querySelector('.t').innerHTML=mochi()</script>")
        await g.screenshot(path='/tmp/icon.png', omit_background=True); await b.close()
asyncio.run(shot())
i = Image.open('/tmp/icon.png').convert('RGBA')
i.resize((256, 256), 1).save(R + '/assets/icon.png'); i.resize((32, 32), 1).save(R + '/assets/tray.png')
# plain bitmaps: Windows shows small compressed ones as black squares
i.save(R + '/assets/icon.ico', sizes=[(s, s) for s in (16, 20, 24, 32, 40, 48, 64, 128, 256)], bitmap_format='bmp')

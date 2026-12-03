# v1.3: ícones do PWA (site) e do app Android a partir do ícone do jogo (desktop/build/icon.png, o olho da criatura).
# Uso: python3 scripts/make-mobile-icons.py   (precisa de Pillow)
from PIL import Image, ImageDraw, ImageFilter
import math, os, sys
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
src = Image.open(os.path.join(ROOT, 'desktop/build/icon.png')).convert('RGBA')  # 1024
S = 1024
def eye_mask(size, w, h, cx, cy):
    m = Image.new('L', (size, size), 0); d = ImageDraw.Draw(m); pts = []
    for i in range(361):
        t = math.radians(i); pts.append((cx + w * math.cos(t), cy + h * math.sin(t) * (abs(math.sin(t)) ** 0.35)))
    d.polygon(pts, fill=255); return m
# só o olho (com uma borda escura suave), fundo transparente
mask = eye_mask(S, 372, 226, S // 2, S // 2 + 10).filter(ImageFilter.GaussianBlur(3))
eye = Image.new('RGBA', (S, S), (0, 0, 0, 0)); eye.paste(src, (0, 0), mask)
glow = Image.new('RGBA', (S, S), (0, 0, 0, 0)); ImageDraw.Draw(glow).ellipse((150, 300, S - 150, S - 280), fill=(170, 24, 12, 150))
glow = glow.filter(ImageFilter.GaussianBlur(70))
fg = Image.alpha_composite(glow, eye)
def bg_layer(n):
    b = Image.new('RGBA', (n, n), (10, 6, 6, 255)); g = Image.new('RGBA', (n, n), (0, 0, 0, 0))
    ImageDraw.Draw(g).ellipse((n * .12, n * .25, n * .88, n * .75), fill=(90, 14, 8, 200)); g = g.filter(ImageFilter.GaussianBlur(n * .09))
    return Image.alpha_composite(b, g)
def full_square(n, scale=0.86):  # ícone quadrado opaco (fundo + olho)
    b = bg_layer(n); f = fg.resize((int(n * scale), int(n * scale)), Image.LANCZOS)
    b.alpha_composite(f, ((n - f.width) // 2, (n - f.height) // 2)); return b
out = os.path.join(ROOT, 'client/public/icons'); os.makedirs(out, exist_ok=True)
src.resize((192, 192), Image.LANCZOS).save(os.path.join(out, 'icon-192.png'))
src.resize((512, 512), Image.LANCZOS).save(os.path.join(out, 'icon-512.png'))
full_square(512, 0.72).save(os.path.join(out, 'maskable-512.png'))   # zona segura do "maskable" = 80% central
full_square(180, 0.92).convert('RGB').save(os.path.join(out, 'apple-touch-icon.png'))
# Android (mobile/android): mipmaps + ícone adaptativo (camada da frente 108 dp, olho dentro dos 66% centrais)
res = os.path.join(ROOT, 'mobile/android/app/src/main/res')
if os.path.isdir(res):
    dens = {'mdpi': 1, 'hdpi': 1.5, 'xhdpi': 2, 'xxhdpi': 3, 'xxxhdpi': 4}
    for d, k in dens.items():
        dd = os.path.join(res, 'mipmap-' + d); os.makedirs(dd, exist_ok=True)
        n = int(48 * k); src.resize((n, n), Image.LANCZOS).save(os.path.join(dd, 'ic_launcher.png'))
        r = full_square(n, 0.9); m = Image.new('L', (n, n), 0); ImageDraw.Draw(m).ellipse((0, 0, n - 1, n - 1), fill=255)
        rr = Image.new('RGBA', (n, n), (0, 0, 0, 0)); rr.paste(r, (0, 0), m); rr.save(os.path.join(dd, 'ic_launcher_round.png'))
        a = int(108 * k); f = Image.new('RGBA', (a, a), (0, 0, 0, 0)); e = fg.resize((int(a * 0.66), int(a * 0.66)), Image.LANCZOS)
        f.alpha_composite(e, ((a - e.width) // 2, (a - e.height) // 2)); f.save(os.path.join(dd, 'ic_launcher_foreground.png'))
        bg_layer(a).save(os.path.join(dd, 'ic_launcher_background.png'))
    # imagem da abertura nativa (Android 12+ mostra o ícone; antes disso, esta tela preta com o olho)
    for d, k in dens.items():
        dd = os.path.join(res, 'drawable-land-' + d); os.makedirs(dd, exist_ok=True)
        w, h = int(480 * k), int(320 * k); sp = Image.new('RGB', (w, h), (0, 0, 0)); e = fg.resize((int(h * 0.55), int(h * 0.55)), Image.LANCZOS)
        sp.paste(e, ((w - e.width) // 2, (h - e.height) // 2), e); sp.save(os.path.join(dd, 'splash.png'))
    print('android ok')
print('ok', out)

"""Photo de matière -> carte de relief raccordable pour l'éclairage à la souris (src/scripts/effects/leather.ts).

Une seule image par matière, empaquetée pour n'avoir qu'une texture à charger :
  R, G = normale (x, y) encodée en 0..1   (z se recalcule dans le shader)
  B    = détail de teinte (luminance de la photo, éclairage d'origine retiré)

Étapes : recadrage carré -> luminance -> on retire l'éclairage de la prise de vue (division par un flou large)
-> raccord sans couture (fondu avec la copie décalée d'une demi-tuile) -> hauteur -> normales (gradients circulaires,
donc la tuile se répète sans joint).

Usage : python3 tools/textures/relief.py <photo.jpg> <sortie-sans-extension> [--taille 1024] [--force 2.2] [--crop x,y,cote]
Sort <sortie>-<taille>.webp et <sortie>-<taille/2>.webp (version mobile). Ne lit que numpy + Pillow.
"""
import argparse
import numpy as np
from PIL import Image, ImageOps


def blur(a, sigma):
    """Flou gaussien circulaire (FFT) : respecte le raccord de la tuile."""
    h, w = a.shape
    fy = np.fft.fftfreq(h)[:, None]; fx = np.fft.fftfreq(w)[None, :]
    g = np.exp(-2 * (np.pi * sigma) ** 2 * (fx ** 2 + fy ** 2))
    return np.real(np.fft.ifft2(np.fft.fft2(a) * g))


def seamless(a):
    """Fondu avec la copie décalée d'une demi-tuile : les bords deviennent le centre de l'autre copie."""
    h, w = a.shape
    sh = np.roll(np.roll(a, h // 2, 0), w // 2, 1)
    y = np.abs(np.linspace(-1, 1, h))[:, None]; x = np.abs(np.linspace(-1, 1, w))[None, :]
    m = np.clip((1 - np.maximum(x, y)) / 0.35, 0, 1)  # 1 au centre, 0 sur les 17 % du bord
    m = m * m * (3 - 2 * m)
    # garder le contraste : un fondu linéaire de deux bruits l'écrase au milieu
    out = a * m + sh * (1 - m)
    k = np.sqrt(m ** 2 + (1 - m) ** 2)
    mu = a.mean()
    return mu + (out - mu) / k


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument('src'); ap.add_argument('out')
    ap.add_argument('--taille', type=int, default=1024)
    ap.add_argument('--force', type=float, default=2.2, help='intensité du relief')
    ap.add_argument('--crop', default='', help='x,y,cote en pixels de la photo (défaut : carré central)')
    ap.add_argument('--echelle', type=float, default=1.0, help='zoom dans la photo (>1 = grain plus gros)')
    a = ap.parse_args()

    im = ImageOps.exif_transpose(Image.open(a.src)).convert('RGB')
    W, H = im.size
    if a.crop:
        x, y, c = map(int, a.crop.split(','))
    else:
        c = int(min(W, H) / a.echelle); x, y = (W - c) // 2, (H - c) // 2
    work = a.taille * 2  # on calcule en 2x puis on réduit : normales plus propres
    im = im.crop((x, y, x + c, y + c)).resize((work, work), Image.LANCZOS)
    rgb = np.asarray(im, dtype=np.float64) / 255.0
    lum = rgb @ np.array([0.2126, 0.7152, 0.0722])

    # 1. retirer l'éclairage de la prise de vue (dégradés, vignettage)
    lum = seamless(lum)
    flat = lum / np.maximum(blur(lum, work / 10), 1e-3)
    flat = (flat - flat.mean()) / (flat.std() + 1e-6)

    # 2. hauteur : creux sombres, crêtes claires ; on adoucit le bruit du capteur
    height = blur(flat, 1.2)
    # 3. normales par gradients circulaires (raccord parfait)
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * 0.5
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * 0.5
    s = a.force * 0.35
    n = np.dstack([-gx * s, gy * s, np.ones_like(gx)])  # y vers le haut (convention GL)
    n /= np.linalg.norm(n, axis=2, keepdims=True)

    # 4. détail de teinte : centré sur 0.5, contraste contenu
    det = np.clip(0.5 + flat * 0.12, 0, 1)

    pack = np.dstack([n[..., 0] * 0.5 + 0.5, n[..., 1] * 0.5 + 0.5, det])
    img = Image.fromarray((np.clip(pack, 0, 1) * 255 + 0.5).astype(np.uint8), 'RGB')
    for t in (a.taille, a.taille // 2):
        img.resize((t, t), Image.LANCZOS).save(f'{a.out}-{t}.webp', quality=92, method=6)
        print(f'{a.out}-{t}.webp')


if __name__ == '__main__':
    main()

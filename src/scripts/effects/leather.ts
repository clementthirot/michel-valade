/**
 * Cuir éclairé à la souris. Markup : `<canvas data-leather="#hex">` dans un hôte `[data-leather-host]`.
 *
 * Attributs facultatifs :
 *   data-tile        taille de la texture, en px (360)
 *   data-bump        profondeur du grain (0.75)
 *   data-sheen       brillance (0.16)
 *   data-light-x/y   position de la lumière au repos, de 0 à 1 (0.3, 0.72)
 *   data-flat        panneau tendu, sans drapé
 *   data-stitch      couture verticale et ourlet du sac
 *   data-smooth      cuir lisse, de 0 à 1 (0)
 *   data-weave       tressage : largeur d'une lanière en px (0 = pas de tressage)
 *
 * Souris : la lumière suit le pointeur. Tactile : elle glisse avec le scroll. Mouvement réduit : image fixe.
 */
import { gsap } from '../gsap';
import { reduce, coarse, BP_MOBILE } from '../env';
import { hexToRgb } from '../../lib/color';
import { u } from '../../lib/url';
import { createShaderCanvas, type ShaderCanvas } from './webgl';
import { LEATHER_SHADER } from './leather-shader';

type LeatherOptions = ReturnType<typeof readOptions>;

const readOptions = ({ dataset }: HTMLCanvasElement) => ({
  color: hexToRgb(dataset.leather || '#8b5a36'),
  tile: Number(dataset.tile || 360),
  bump: Number(dataset.bump ?? 0.75),
  sheen: Number(dataset.sheen ?? 0.16),
  smooth: Number(dataset.smooth ?? 0),
  weave: Number(dataset.weave ?? 0),
  draped: dataset.flat === undefined,
  stitched: Boolean(dataset.stitch),
  restLight: { x: Number(dataset.lightX ?? 0.3), y: Number(dataset.lightY ?? 0.72) },
});

export function createLeather(canvas: HTMLCanvasElement): Leather | null {
  const shader = createShaderCanvas(canvas, LEATHER_SHADER, { alpha: false });
  return shader && new Leather(canvas, shader, readOptions(canvas));
}

export class Leather {
  private color: [number, number, number];
  private light: { x: number; y: number };
  private targetLight: { x: number; y: number };
  /** Reflet qui balaie le cuir pendant le scroll. */
  private sweep = { position: reduce ? 0.7 : -0.6 };
  private visible = false;
  private textureReady = false;
  private outdated = true;
  private frame = 0;

  constructor(
    private canvas: HTMLCanvasElement,
    private shader: ShaderCanvas,
    private options: LeatherOptions,
  ) {
    this.color = options.color;
    this.light = { ...options.restLight };
    this.targetLight = { ...options.restLight };
    this.loadTexture();
    this.redrawWhenShownOrResized();
    if (reduce) return;
    this.followPointer();
    this.sweepOnScroll();
  }

  setColor(hex: string) {
    const target = hexToRgb(hex);
    if (reduce) {
      this.color = target;
      this.requestDraw();
      return;
    }
    const [r, g, b] = this.color;
    const current = { r, g, b };
    gsap.to(current, {
      r: target[0],
      g: target[1],
      b: target[2],
      duration: 0.9,
      ease: 'expo.out',
      onUpdate: () => {
        this.color = [current.r, current.g, current.b];
        this.requestDraw();
      },
    });
  }

  private loadTexture() {
    const { gl, uniform } = this.shader;
    const texture = gl.createTexture();
    loadGrainImage()
      .then((image) => {
        gl.bindTexture(gl.TEXTURE_2D, texture);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGB, gl.RGB, gl.UNSIGNED_BYTE, image);
        gl.generateMipmap(gl.TEXTURE_2D);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
        gl.uniform1i(uniform('tMap'), 0);
        this.textureReady = true;
        this.canvas.classList.add('is-ready');
        this.requestDraw();
      })
      .catch(() => {}); // sans texture, le fond CSS reste en place
  }

  private redrawWhenShownOrResized() {
    new IntersectionObserver(
      ([entry]) => {
        this.visible = entry.isIntersecting;
        if (this.visible) this.requestDraw();
      },
      { rootMargin: '100px' },
    ).observe(this.canvas);
    new ResizeObserver(() => this.requestDraw()).observe(this.canvas);
  }

  private followPointer() {
    const host = this.canvas.closest<HTMLElement>('[data-leather-host]') ?? this.canvas;
    const moveLight = (event: PointerEvent) => {
      const rect = this.canvas.getBoundingClientRect();
      this.targetLight.x = (event.clientX - rect.left) / rect.width;
      this.targetLight.y = 1 - (event.clientY - rect.top) / rect.height;
      this.requestDraw();
    };
    host.addEventListener('pointermove', moveLight);
    host.addEventListener('pointerdown', moveLight);
    if (coarse) return;
    host.addEventListener('pointerleave', () => {
      this.targetLight = { ...this.options.restLight };
      this.requestDraw();
    });
  }

  private sweepOnScroll() {
    gsap.fromTo(
      this.sweep,
      { position: -0.6 },
      {
        position: 1.9,
        ease: 'none',
        scrollTrigger: {
          trigger: this.canvas,
          start: 'top bottom',
          end: 'bottom top',
          scrub: true,
          onUpdate: ({ progress }) => {
            if (coarse) this.targetLight = { x: 0.15 + 0.7 * progress, y: 0.85 - 0.35 * progress };
            this.requestDraw();
          },
        },
      },
    );
  }

  private requestDraw() {
    this.outdated = true;
    if (!this.frame && this.visible) this.frame = requestAnimationFrame(this.renderFrame);
  }

  /** Ne redessine que si quelque chose a changé, puis tant que la lumière bouge. */
  private renderFrame = () => {
    this.frame = 0;
    if (!this.visible || !this.textureReady) return;
    const { light, targetLight } = this;
    const lightMoves =
      Math.abs(targetLight.x - light.x) + Math.abs(targetLight.y - light.y) > 0.001;
    if (lightMoves || this.outdated) this.draw();
    this.outdated = false;
    if (lightMoves) this.frame = requestAnimationFrame(this.renderFrame);
  };

  private draw() {
    const { gl, uniform, resize, draw } = this.shader;
    const { light, targetLight, options } = this;
    const pixelRatio = Math.min(devicePixelRatio, coarse ? 1.25 : 1.5);
    const [width, height] = resize(pixelRatio);
    const narrow = this.canvas.clientWidth < BP_MOBILE;
    const pxPerMm = (narrow ? 7 : 9) * pixelRatio;
    light.x += (targetLight.x - light.x) * 0.08;
    light.y += (targetLight.y - light.y) * 0.08;

    gl.uniform2f(uniform('uRes'), width, height);
    gl.uniform2f(uniform('uLight'), light.x, light.y);
    gl.uniform3fv(uniform('uColor'), this.color);
    gl.uniform1f(uniform('uTile'), options.tile * pixelRatio);
    gl.uniform1f(uniform('uSheen'), options.sheen);
    gl.uniform1f(uniform('uBump'), options.bump);
    gl.uniform1f(uniform('uStitch'), options.stitched ? 1 : 0);
    gl.uniform3f(
      uniform('uSeam'),
      Math.round(width * (narrow ? 0.9 : 0.8)),
      5.5 * pxPerMm,
      pxPerMm,
    );
    gl.uniform1f(uniform('uDrape'), options.draped ? 1 : 0);
    gl.uniform1f(uniform('uSmooth'), options.smooth);
    gl.uniform1f(uniform('uWeave'), options.weave * pixelRatio);
    gl.uniform1f(uniform('uSweep'), this.sweep.position);
    draw();
  }
}

let grainImage: Promise<HTMLImageElement> | undefined;

/** Carte de relief du grain, chargée une seule fois et partagée par tous les cuirs de la page. */
function loadGrainImage() {
  const size = coarse || innerWidth < BP_MOBILE ? 512 : 1024;
  grainImage ??= new Promise((resolve, reject) => {
    const image = new Image();
    image.decoding = 'async';
    image.onload = () => resolve(image);
    image.onerror = reject;
    image.src = u(`/textures/grain-pleine-fleur-${size}.webp`);
  });
  return grainImage;
}

/**
 * The strand behind the hero: two of Rex's chains drawn in glyphs, drifting
 * through the Rex gradient. Typing in the search makes it surge for a moment.
 */
import { $, reducedMotion } from "./dom.ts";

type Rgb = [number, number, number];

/**
 * How fast the chains drift: 0.5 is half as fast, 2 twice, 0 still.
 * ?speed=0.5 in the URL overrides it, for trying another one.
 */
const SPEED = 1;
/** How far the drift moves on in a second at speed 1. */
const DRIFT_PER_SECOND = 0.96;
/** How much of a surge is left after a second. */
const SURGE_LEFT_PER_SECOND = 0.086;
/** The longest step between frames, in seconds, so a return to the tab doesn't jump. */
const MAX_STEP = 0.1;

/** Glyphs from faint to dense. */
const RAMP = " .·-=+≡◦○●";
/**
 * The chains are laid out on a field at least this wide; a narrower screen
 * shows its middle, so the waves keep their shape instead of bunching up.
 */
const FIELD_MIN_WIDTH = 520;
/**
 * Chain thickness is tuned for a hero about this tall; a taller hero (a phone)
 * keeps the same thickness in pixels instead of one wide glow.
 */
const FIELD_REF_HEIGHT = 600;
/** Crest to chin of the Rex gradient. */
const PALETTE_VARS = ["--sun", "--ember", "--rose", "--violet", "--cyan"];

const lerp = (a: number, b: number, k: number): number => a + (b - a) * k;

/** The speed asked for in a URL's query, or the default when there is none or it is not a number from 0 up. */
export function speedFrom(search: string, fallback: number = SPEED): number {
  const asked = Number.parseFloat(new URLSearchParams(search).get("speed") ?? "");
  return Number.isFinite(asked) && asked >= 0 ? asked : fallback;
}

export class Strand {
  readonly #canvas: HTMLCanvasElement;
  readonly #ctx: CanvasRenderingContext2D;
  readonly #hero: HTMLElement;
  readonly #speed: number;
  #cell = 14;
  #cols = 0;
  #rows = 0;
  #t = 0;
  #energy = 1.4;
  #frame = 0;
  #last = 0;
  #palette: Rgb[] = [];

  constructor(canvas: HTMLCanvasElement, hero: HTMLElement, speed: number) {
    const ctx = canvas.getContext("2d");
    if (!ctx) throw new Error("canvas 2d context unavailable");
    this.#canvas = canvas;
    this.#ctx = ctx;
    this.#hero = hero;
    this.#speed = speed;
  }

  start(): void {
    this.#readPalette();
    this.#resize();
    addEventListener("resize", () => {
      this.#resize();
      this.#draw();
    });
    void document.fonts.ready.then(() => {
      this.#resize();
      this.#draw();
    });
    if (reducedMotion()) this.#draw();
    else requestAnimationFrame(this.#loop);
  }

  /** Picks up the colors of a new theme. */
  recolor(): void {
    this.#readPalette();
    this.#draw();
  }

  /** A brief surge, as when the reader types in the search. */
  pulse(): void {
    this.#energy = 2.2;
    if (reducedMotion()) this.#draw();
  }

  #resize(): void {
    const canvas = this.#canvas;
    canvas.style.height = `${this.#hero.offsetHeight}px`;
    const dpr = Math.min(devicePixelRatio || 1, 2);
    const r = canvas.getBoundingClientRect();
    // 14px glyphs on wide screens, smaller on narrow ones so a phone still
    // gets enough glyphs to draw the chains instead of a few big symbols.
    this.#cell = Math.max(8, Math.min(14, Math.round((14 * r.width) / 900)));
    canvas.width = r.width * dpr;
    canvas.height = r.height * dpr;
    this.#ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    this.#cols = Math.ceil(r.width / this.#cell);
    this.#rows = Math.ceil(r.height / this.#cell);
    this.#ctx.font = `500 ${this.#cell - 2}px "Geist Mono", monospace`;
    this.#ctx.textBaseline = "top";
  }

  #readPalette(): void {
    const style = getComputedStyle(document.documentElement);
    this.#palette = PALETTE_VARS.map((v) => {
      const hex = style.getPropertyValue(v).trim().replace("#", "");
      return [0, 2, 4].map((i) => Number.parseInt(hex.slice(i, i + 2), 16)) as Rgb;
    });
  }

  #color(u: number): Rgb {
    const p = this.#palette;
    const x = Math.max(0, Math.min(0.9999, u)) * (p.length - 1);
    const i = Math.floor(x);
    const k = x - i;
    const a = p[i] as Rgb;
    const b = p[i + 1] as Rgb;
    return [lerp(a[0], b[0], k), lerp(a[1], b[1], k), lerp(a[2], b[2], k)];
  }

  #draw(): void {
    const ctx = this.#ctx;
    const cell = this.#cell;
    const t = this.#t;
    const w = this.#canvas.clientWidth;
    const h = this.#canvas.clientHeight;
    const boost = document.documentElement.dataset.theme === "light" ? 1.3 : 1; // a pale ground needs more ink
    const tall = Math.max(1, h / FIELD_REF_HEIGHT);
    ctx.clearRect(0, 0, w, h);
    for (let y = 0; y < this.#rows; y++) {
      for (let x = 0; x < this.#cols; x++) {
        const sx = x / this.#cols; // position on screen
        const ny = y / this.#rows;
        const nx = 0.5 + (x * cell - w / 2) / Math.max(w, FIELD_MIN_WIDTH); // position on the field
        // two drifting chains
        const r1 = Math.sin(nx * 6.0 + t * 0.6 + Math.sin(ny * 3 + t * 0.3) * 1.6) - (ny - 0.35) * 5.5 * tall;
        const r2 = Math.sin(nx * 4.2 - t * 0.45 + 2.1) - (ny - 0.72) * 6.5 * tall;
        let v = Math.max(Math.exp(-r1 * r1 * 0.9), Math.exp(-r2 * r2 * 1.1) * 0.8);
        v *= 0.55 + 0.45 * Math.sin(nx * 31 + ny * 17 + t * 1.7) ** 2;
        v = Math.min(1, v * this.#energy);
        if (v < 0.12) continue;
        const glyph = RAMP[Math.min(RAMP.length - 1, Math.floor(v * RAMP.length))] ?? " ";
        const [r, g, b] = this.#color(0.05 + (1 - sx) * 0.55 + ny * 0.45 + Math.sin(t * 0.25 + nx * 3) * 0.08);
        const alpha = Math.min(1, (0.24 + v * 0.72) * boost);
        ctx.fillStyle = `rgba(${r | 0},${g | 0},${b | 0},${alpha.toFixed(3)})`;
        ctx.fillText(glyph, x * cell, y * cell);
      }
    }
  }

  /** Moves on by the time passed, not by frame, so every refresh rate drifts alike. */
  #loop = (now: number): void => {
    const step = Math.min(MAX_STEP, Math.max(0, (now - (this.#last || now)) / 1000));
    this.#last = now;
    if (!document.hidden) {
      this.#t += step * DRIFT_PER_SECOND * this.#speed;
      this.#energy = lerp(this.#energy, 1, 1 - SURGE_LEFT_PER_SECOND ** step);
      if (++this.#frame % 2 === 0) this.#draw();
    }
    requestAnimationFrame(this.#loop);
  };
}

export function createStrand(): Strand {
  return new Strand($<HTMLCanvasElement>(".strand"), $(".hero"), speedFrom(location.search));
}

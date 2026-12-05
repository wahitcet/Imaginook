import {
  BlurStyle,
  PaintStyle,
  Skia,
  StrokeCap,
  StrokeJoin,
  TileMode,
  type SkCanvas,
  type SkColor,
  type SkFont,
  type SkImage,
  type SkMaskFilter,
  type SkPaint,
  type SkPathBuilder,
  type SkShader,
} from '@shopify/react-native-skia';

/**
 * A small drawing kit around a Skia canvas for the arcade games. Paints, paths and gradients are made
 * once and reused every frame: on the web every Skia object lives in WebAssembly memory and must be
 * freed by hand, so nothing here is created per frame. (A recorded picture keeps its own copy of the
 * paint and path, so reusing them right after a draw call is safe.)
 */
export class Ink {
  c!: SkCanvas;
  font: SkFont | null = null;
  private colors = new Map<string, SkColor>();
  private fillP = Skia.Paint();
  private strokeP = Skia.Paint();
  private shaderP = Skia.Paint();
  private glowP = Skia.Paint();
  private imageP = Skia.Paint();
  private blurs = new Map<number, SkMaskFilter>();
  private shaders = new Map<string, SkShader>();
  private paths: SkPathBuilder[] = [];
  private pathIndex = 0;

  constructor() {
    for (const p of [this.fillP, this.strokeP, this.shaderP, this.glowP, this.imageP]) p.setAntiAlias(true);
    this.strokeP.setStyle(PaintStyle.Stroke);
    this.strokeP.setStrokeCap(StrokeCap.Round);
    this.strokeP.setStrokeJoin(StrokeJoin.Round);
  }

  /** Starts a frame on this canvas. */
  begin(canvas: SkCanvas) {
    this.c = canvas;
    this.pathIndex = 0;
  }

  color(css: string): SkColor {
    let c = this.colors.get(css);
    if (!c) {
      c = Skia.Color(css);
      this.colors.set(css, c);
    }
    return c;
  }

  fill(css: string, alpha = 1): SkPaint {
    this.fillP.setColor(this.color(css));
    this.fillP.setAlphaf(alpha);
    return this.fillP;
  }

  stroke(css: string, width: number, alpha = 1): SkPaint {
    this.strokeP.setColor(this.color(css));
    this.strokeP.setAlphaf(alpha);
    this.strokeP.setStrokeWidth(width);
    return this.strokeP;
  }

  /** A soft, blurred fill: halos, shadows and light. */
  glow(css: string, blur: number, alpha = 1): SkPaint {
    const key = Math.max(1, Math.round(blur));
    let mf = this.blurs.get(key);
    if (!mf) {
      mf = Skia.MaskFilter.MakeBlur(BlurStyle.Normal, key, true);
      this.blurs.set(key, mf);
    }
    this.glowP.setMaskFilter(mf);
    this.glowP.setColor(this.color(css));
    this.glowP.setAlphaf(alpha);
    return this.glowP;
  }

  /** A gradient paint, made once per key. Gradients are in local units: translate the canvas to move them. */
  linear(key: string, x0: number, y0: number, x1: number, y1: number, stops: string[], pos?: number[], alpha = 1): SkPaint {
    let sh = this.shaders.get(key);
    if (!sh) {
      sh = Skia.Shader.MakeLinearGradient(
        { x: x0, y: y0 },
        { x: x1, y: y1 },
        stops.map((s) => this.color(s)),
        pos ?? null,
        TileMode.Clamp,
      );
      this.shaders.set(key, sh);
    }
    this.shaderP.setShader(sh);
    this.shaderP.setAlphaf(alpha);
    return this.shaderP;
  }

  radial(key: string, cx: number, cy: number, r: number, stops: string[], pos?: number[], alpha = 1): SkPaint {
    let sh = this.shaders.get(key);
    if (!sh) {
      sh = Skia.Shader.MakeRadialGradient({ x: cx, y: cy }, r, stops.map((s) => this.color(s)), pos ?? null, TileMode.Clamp);
      this.shaders.set(key, sh);
    }
    this.shaderP.setShader(sh);
    this.shaderP.setAlphaf(alpha);
    return this.shaderP;
  }

  /** A path builder from the pool, empty and ready: draw it with draw(). */
  path(): SkPathBuilder {
    let p = this.paths[this.pathIndex];
    if (!p) {
      p = Skia.PathBuilder.Make();
      this.paths.push(p);
    } else p.reset();
    this.pathIndex++;
    return p;
  }

  /** Draws what the builder holds; the finished path is freed right away (the recording keeps a copy). */
  draw(builder: SkPathBuilder, paint: SkPaint) {
    const path = builder.detach();
    this.c.drawPath(path, paint);
    path.dispose();
  }

  // ---- shapes ----

  circle(x: number, y: number, r: number, paint: SkPaint) {
    this.c.drawCircle(x, y, r, paint);
  }

  oval(x: number, y: number, rx: number, ry: number, paint: SkPaint) {
    this.c.drawOval({ x: x - rx, y: y - ry, width: rx * 2, height: ry * 2 }, paint);
  }

  rect(x: number, y: number, w: number, h: number, paint: SkPaint) {
    this.c.drawRect({ x, y, width: w, height: h }, paint);
  }

  rrect(x: number, y: number, w: number, h: number, r: number, paint: SkPaint) {
    this.c.drawRRect({ rect: { x, y, width: w, height: h }, rx: r, ry: r }, paint);
  }

  /** A star with `points` tips, centered at x, y. */
  star(x: number, y: number, r: number, paint: SkPaint, points = 5, inner = 0.48, turn = 0) {
    const p = this.path();
    for (let i = 0; i < points * 2; i++) {
      const rad = i % 2 === 0 ? r : r * inner;
      const a = -Math.PI / 2 + (i * Math.PI) / points + turn;
      if (i === 0) p.moveTo(x + rad * Math.cos(a), y + rad * Math.sin(a));
      else p.lineTo(x + rad * Math.cos(a), y + rad * Math.sin(a));
    }
    p.close();
    this.draw(p, paint);
  }

  /** A filled polygon through the points [x0, y0, x1, y1, ...]. */
  poly(pts: number[], paint: SkPaint) {
    const p = this.path();
    p.moveTo(pts[0], pts[1]);
    for (let i = 2; i < pts.length; i += 2) p.lineTo(pts[i], pts[i + 1]);
    p.close();
    this.draw(p, paint);
  }

  heart(x: number, y: number, s: number, paint: SkPaint) {
    const p = this.path();
    p.moveTo(x, y + s * 0.9);
    p.cubicTo(x - s * 1.3, y + s * 0.1, x - s * 0.7, y - s, x, y - s * 0.35);
    p.cubicTo(x + s * 0.7, y - s, x + s * 1.3, y + s * 0.1, x, y + s * 0.9);
    p.close();
    this.draw(p, paint);
  }

  image(img: SkImage, x: number, y: number, w: number, h: number, alpha = 1) {
    this.imageP.setAlphaf(alpha);
    this.c.drawImageRect(img, { x: 0, y: 0, width: img.width(), height: img.height() }, { x, y, width: w, height: h }, this.imageP);
  }

  /** Text with a dark outline, centered on x (or left-aligned), baseline at y. */
  text(s: string, x: number, y: number, size: number, css: string, align: 'center' | 'left' = 'center', alpha = 1) {
    const font = this.font;
    if (!font) return;
    font.setSize(size);
    const w = align === 'center' ? font.getTextWidth(s) : 0;
    const sx = x - w / 2;
    this.c.drawText(s, sx, y, this.stroke('#2B1D52', size * 0.18, alpha * 0.7), font);
    this.c.drawText(s, sx, y, this.fill(css, alpha), font);
  }

  dispose() {
    for (const p of [this.fillP, this.strokeP, this.shaderP, this.glowP, this.imageP]) p.dispose();
    this.blurs.forEach((m) => m.dispose());
    this.shaders.forEach((s) => s.dispose());
    this.paths.forEach((p) => p.dispose());
    this.blurs.clear();
    this.shaders.clear();
    this.paths = [];
  }
}

/** A hex color with transparency, as a CSS rgba() string. */
export function rgba(hex: string, alpha: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  return `rgba(${(n >> 16) & 255}, ${(n >> 8) & 255}, ${n & 255}, ${alpha})`;
}

/** Shades a hex color: amount > 0 lightens toward white, < 0 darkens toward black. */
export function shade(hex: string, amount: number): string {
  const n = parseInt(hex.slice(1, 7), 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  const t = amount > 0 ? 255 : 0;
  const k = Math.abs(amount);
  const mixc = (c: number) => Math.round(c + (t - c) * k);
  return '#' + ((1 << 24) | (mixc(r) << 16) | (mixc(g) << 8) | mixc(b)).toString(16).slice(1);
}

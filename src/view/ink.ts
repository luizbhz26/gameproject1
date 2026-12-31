// Desenho livre em pixels: triângulos coloridos num só lote, rasterizados na resolução da arte.
import { Buffer, BufferUsage, Filter, Geometry, GlProgram, Mesh, RenderTexture, Shader, Sprite, type BLEND_MODES, type Renderer } from 'pixi.js';

const MAX = 21000;
let order: Uint32Array | undefined;

const program = (dither: boolean) => GlProgram.from({
  name: dither ? 'tinta-pontilhada' : 'tinta',
  vertex: `
in vec2 aPosition; in vec4 aColor;
out vec4 vColor;
uniform mat3 uProjectionMatrix; uniform mat3 uWorldTransformMatrix; uniform mat3 uTransformMatrix;
void main(void) {
  gl_Position = vec4((uProjectionMatrix * uWorldTransformMatrix * uTransformMatrix * vec3(aPosition, 1.0)).xy, 0.0, 1.0);
  vColor = aColor;
}`,
  // A transparência vira pontilhado, como na névoa e nos céus.
  fragment: dither ? `
in vec4 vColor; out vec4 finalColor;
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
void main(void) {
  if (vColor.a < bayer2(0.5 * gl_FragCoord.xy) * 0.25 + bayer2(gl_FragCoord.xy) + 0.03) discard;
  finalColor = vec4(vColor.rgb, 1.0);
}` : `
in vec4 vColor; out vec4 finalColor;
void main(void) { finalColor = vec4(vColor.rgb * vColor.a, vColor.a); }`,
});

export class Ink {
  readonly mesh: Mesh<Geometry, Shader>;
  /** Imagem já em pixels, quando `pixels` foi pedido. */
  readonly sprite?: Sprite;
  private readonly floats = new Float32Array(MAX * 3);
  private readonly ints = new Uint32Array(this.floats.buffer);
  private readonly buffer = new Buffer({ data: this.floats, usage: BufferUsage.VERTEX | BufferUsage.COPY_DST });
  private readonly geometry: Geometry;
  private readonly target?: RenderTexture;
  private n = 0;
  private painted = true;
  /** Deslocamento aplicado ao que for desenhado em seguida. */
  dx = 0;

  constructor(pixels?: { w: number; h: number; blend: BLEND_MODES }) {
    order ??= Uint32Array.from({ length: MAX }, (_, i) => i);
    this.geometry = new Geometry({
      attributes: {
        aPosition: { buffer: this.buffer, format: 'float32x2', stride: 12, offset: 0 },
        aColor: { buffer: this.buffer, format: 'unorm8x4', stride: 12, offset: 8 },
      },
      indexBuffer: order, indexCount: 3,
    });
    this.mesh = new Mesh({ geometry: this.geometry, shader: new Shader({ glProgram: program(pixels?.blend === 'normal'), resources: {} }) });
    if (pixels) {
      this.target = RenderTexture.create({ width: pixels.w, height: pixels.h, scaleMode: 'nearest', antialias: false });
      this.sprite = new Sprite({ texture: this.target, blendMode: pixels.blend });
    }
  }

  /** Envia o que foi desenhado neste quadro e recomeça do zero. */
  flush(renderer?: Renderer) {
    const { n } = this;
    this.n = 0; this.dx = 0;
    this.mesh.visible = n > 0;
    if (n) {
      this.geometry.indexCount = n;
      this.buffer.update(n * 12);
    }
    if (!this.target || !renderer) return;
    this.sprite!.visible = n > 0;
    if (n || this.painted) renderer.render({ container: this.mesh, target: this.target, clear: true, clearColor: [0, 0, 0, 0] });
    this.painted = n > 0;
  }

  /** Cada vértice pode ter a sua opacidade; sem dizer, repete a do anterior. */
  tri(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, color: number, alpha = 1, a2 = alpha, a3 = a2) {
    if (this.n + 3 > MAX || (alpha <= 0 && a2 <= 0 && a3 <= 0)) return;
    const rgb = ((color & 255) << 16) | (color & 0xff00) | (color >> 16), of = (a: number) => ((Math.round(Math.max(0, Math.min(1, a)) * 255) << 24) | rgb) >>> 0;
    const c = of(alpha);
    const { floats: f, ints, dx } = this;
    let i = this.n * 3;
    f[i++] = x1 + dx; f[i++] = y1; ints[i++] = c;
    f[i++] = x2 + dx; f[i++] = y2; ints[i++] = a2 === alpha ? c : of(a2);
    f[i++] = x3 + dx; f[i++] = y3; ints[i++] = a3 === alpha ? c : of(a3);
    this.n += 3;
  }
  quad(x1: number, y1: number, x2: number, y2: number, x3: number, y3: number, x4: number, y4: number, c: number, a = 1) {
    this.tri(x1, y1, x2, y2, x3, y3, c, a);
    this.tri(x1, y1, x3, y3, x4, y4, c, a);
  }
  rect(x: number, y: number, w: number, h: number, c: number, a = 1) { this.quad(x, y, x + w, y, x + w, y + h, x, y + h, c, a); }
  disc(x: number, y: number, r: number, c: number, a = 1, ry = r) {
    if (r < 0.4) return;
    const n = Math.max(6, Math.min(26, Math.ceil(r * 1.6)));
    for (let i = 1; i < n - 1; i++) {
      const u = (i / n) * Math.PI * 2, v = ((i + 1) / n) * Math.PI * 2;
      this.tri(x + r, y, x + Math.cos(u) * r, y + Math.sin(u) * ry, x + Math.cos(v) * r, y + Math.sin(v) * ry, c, a);
    }
  }
  /** Clarão que se apaga em direção à borda. */
  glow(x: number, y: number, r: number, c: number, a = 1, ry = r) {
    for (let i = 0; i < 20; i++) {
      const u = (i / 20) * Math.PI * 2, v = ((i + 1) / 20) * Math.PI * 2;
      this.tri(x, y, x + Math.cos(u) * r, y + Math.sin(u) * ry, x + Math.cos(v) * r, y + Math.sin(v) * ry, c, a, 0);
    }
  }
  /** Feixe vertical, forte no meio e apagado dos lados. */
  beam(x: number, y1: number, y2: number, w: number, c: number, a = 1) {
    for (const o of [-w, w]) {
      this.tri(x, y1, x, y2, x + o, y2, c, a, a, 0);
      this.tri(x, y1, x + o, y2, x + o, y1, c, a, 0);
    }
  }
  ring(x: number, y: number, rx: number, ry: number, w: number, c: number, a = 1, from = 0, to = Math.PI * 2) {
    if (rx <= 0.5 || w <= 0) return;
    const n = Math.max(4, Math.ceil(Math.min(44, rx * 1.3 + 8) * (to - from) / 6.283));
    const ix = Math.max(0, rx - w), iy = Math.max(0, ry - w * Math.max(0.45, ry / rx));
    for (let i = 0; i < n; i++) {
      const u = from + ((to - from) * i) / n, v = from + ((to - from) * (i + 1)) / n;
      const cu = Math.cos(u), su = Math.sin(u), cv = Math.cos(v), sv = Math.sin(v);
      this.quad(x + cu * rx, y + su * ry, x + cv * rx, y + sv * ry, x + cv * ix, y + sv * iy, x + cu * ix, y + su * iy, c, a);
    }
  }
  /** Traço reto; com `w2`, afina até a outra ponta. */
  line(x1: number, y1: number, x2: number, y2: number, w: number, c: number, a = 1, w2 = w) {
    const d = Math.hypot(x2 - x1, y2 - y1) || 1, nx = (-(y2 - y1) / d) * 0.5, ny = ((x2 - x1) / d) * 0.5;
    this.quad(x1 + nx * w, y1 + ny * w, x2 + nx * w2, y2 + ny * w2, x2 - nx * w2, y2 - ny * w2, x1 - nx * w, y1 - ny * w, c, a);
  }
  /** Desenho pequeno em linhas de texto: cada caractere escolhe uma cor da paleta e o espaço é vazio. */
  glyph(rows: readonly string[], x: number, y: number, palette: readonly number[], size = 1, a = 1) {
    rows.forEach((row, j) => {
      for (let i = 0; i < row.length;) {
        const ch = row[i];
        let n = 1;
        while (row[i + n] === ch) n++;
        if (ch !== ' ') this.rect(x + i * size, y + j * size, n * size, size, palette[Number(ch)], a);
        i += n;
      }
    });
  }
}

/** Contorno e labaredas de cor em volta da silhueta: elites e chefes enfurecidos. */
export class AuraFilter extends Filter {
  constructor(color: number) {
    super({
      glProgram: GlProgram.from({
        name: 'aura', vertex: `
in vec2 aPosition;
out vec2 vTextureCoord; out vec2 vTexel;
uniform vec4 uInputSize; uniform vec4 uOutputFrame; uniform vec4 uOutputTexture;
void main(void) {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(position, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
  vTexel = uInputSize.zw;
}`, fragment: `
in vec2 vTextureCoord; in vec2 vTexel;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uTime; uniform float uSize; uniform float uPower; uniform vec3 uColor;
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
void main(void) {
  vec2 px = vTexel * uSize;
  vec2 g = floor(vTextureCoord / px) + 0.5;
  vec2 uv = g * px;
  float edge = max(max(texture(uTexture, uv + vec2(px.x, 0.0)).a, texture(uTexture, uv - vec2(px.x, 0.0)).a), max(texture(uTexture, uv + vec2(0.0, px.y)).a, texture(uTexture, uv - vec2(0.0, px.y)).a));
  float n = vnoise(vec2(g.x * 0.22, g.y * 0.13 + uTime * 3.2));
  float v = 0.0;
  for (int i = 1; i <= 8; i++) {
    float f = float(i);
    float a = texture(uTexture, uv + vec2((n - 0.5) * f * 0.9, f * (0.7 + uPower * 0.9)) * px).a;
    v = max(v, step(0.5, a) * (1.0 - f / 9.0));
  }
  float flame = step(n * 0.95 + 0.08, v) * (0.35 + 0.65 * v);
  float a = max(step(0.5, edge) * 0.85, flame * (0.25 + 0.6 * uPower)) * min(1.0, 0.45 + uPower);
  finalColor = vec4(uColor * a, a * 0.35);
}` }),
      resources: { aura: {
        uTime: { value: 0, type: 'f32' }, uSize: { value: 3, type: 'f32' }, uPower: { value: 0, type: 'f32' },
        uColor: { value: new Float32Array([(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255]), type: 'vec3<f32>' },
      } },
    });
  }
  get u() { return this.resources.aura.uniforms as { uTime: number; uSize: number; uPower: number }; }
}

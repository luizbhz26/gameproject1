// A luz da cena: volume nos personagens, brilho que se espalha, raios do astro e chão molhado.
import { Filter, GlProgram, RenderTexture, Texture, type FilterSystem, type RenderSurface } from 'pixi.js';
import { noise, vertex } from './shaders';

type Rgb = Float32Array;
const LAMPS = 12;

/** Dá volume às figuras: o astro ilumina a borda voltada para ele e cada magia acende quem está perto. */
export class FigureLight extends Filter {
  constructor() {
    super({
      // Folga para que a borda da figura sempre encontre o vazio ao lado.
      padding: 18,
      glProgram: GlProgram.from({
        name: 'volume', vertex: `
in vec2 aPosition;
out vec2 vTextureCoord; out vec2 vTexel; out vec2 vPos;
uniform vec4 uInputSize; uniform vec4 uOutputFrame; uniform vec4 uOutputTexture;
void main(void) {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  vPos = position;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(position, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
  vTexel = uInputSize.zw;
}`, fragment: `
in vec2 vTextureCoord; in vec2 vTexel; in vec2 vPos;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uPixel; uniform vec4 uSun; uniform vec3 uSunColor; uniform vec3 uShade; uniform vec4 uLamp[${LAMPS}]; uniform vec4 uLampColor[${LAMPS}];
float solid(vec2 o) { return smoothstep(0.6, 0.9, texture(uTexture, vTextureCoord + o * uPixel * vTexel).a); }
float lum(vec2 o) { return dot(texture(uTexture, vTextureCoord + o * uPixel * vTexel).rgb, vec3(0.3, 0.59, 0.11)); }
void main(void) {
  vec4 c = texture(uTexture, vTextureCoord);
  float body = smoothstep(0.6, 0.9, c.a);
  // Sombras e reflexos no chão passam como estão.
  if (body < 0.01) { finalColor = c; return; }
  // A normal sai da silhueta: perto da borda, a superfície se vira para fora.
  vec2 rim = vec2(0.0), round = vec2(0.0);
  for (int i = 0; i < 8; i++) {
    float a = float(i) * 0.7854;
    vec2 d = vec2(cos(a), sin(a));
    rim += d * (1.0 - solid(floor(d * 1.42 + 0.5)));
    round += d * (1.0 - solid(floor(d * 5.0 + 0.5)));
  }
  vec2 relief = vec2(lum(vec2(-1.0, 0.0)) - lum(vec2(1.0, 0.0)), lum(vec2(0.0, -1.0)) - lum(vec2(0.0, 1.0)));
  vec3 n = normalize(vec3(rim * 0.12 + round * 0.24 - relief * 0.7, 0.62));
  vec2 to = uSun.xy - vPos;
  vec3 l = normalize(vec3(to / max(length(to), 1.0), 0.32));
  float lit = floor(dot(n, l) * 6.0 + 0.5) / 6.0;
  vec3 base = c.rgb;
  vec3 col = base * mix(0.62, 1.14, smoothstep(-0.5, 0.7, lit));
  col += uShade * 0.16 * (1.0 - smoothstep(-0.5, 0.2, lit)) * (0.4 + base);
  col += uSunColor * uSun.z * smoothstep(0.45, 1.0, lit) * (0.1 + base * 0.6);
  // Fio de luz no contorno voltado para o astro.
  float edge = clamp(dot(rim, l.xy) * 0.42, 0.0, 1.0);
  col += uSunColor * uSun.z * floor(edge * 3.0 + 0.5) / 3.0 * 0.75;
  for (int i = 0; i < ${LAMPS}; i++) {
    vec4 lamp = uLamp[i];
    if (lamp.w <= 0.0) continue;
    vec2 d = lamp.xy - vPos;
    float near = max(0.0, 1.0 - length(d) / lamp.z);
    if (near <= 0.0) continue;
    float hit = max(0.0, dot(n, normalize(vec3(d / lamp.z * 2.4, 0.42))));
    float power = floor(near * near * hit * lamp.w * 8.0 + 0.5) / 8.0;
    col += uLampColor[i].rgb * power * (0.22 + base * 1.25);
    col += uLampColor[i].rgb * clamp(dot(rim, normalize(d)) * 0.4, 0.0, 1.0) * near * lamp.w * 0.5;
  }
  finalColor = vec4(mix(c.rgb, min(col, vec3(1.0)) * c.a, body), c.a);
}` }),
      resources: { light: {
        uPixel: { value: 3, type: 'f32' }, uSun: { value: new Float32Array(4), type: 'vec4<f32>' },
        uSunColor: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' }, uShade: { value: new Float32Array(3), type: 'vec3<f32>' },
        uLamp: { value: new Float32Array(LAMPS * 4), type: 'vec4<f32>', size: LAMPS }, uLampColor: { value: new Float32Array(LAMPS * 4), type: 'vec4<f32>', size: LAMPS },
      } },
    });
  }
  private count = 0;
  get u() { return this.resources.light.uniforms as { uPixel: number; uSun: Rgb; uSunColor: Rgb; uShade: Rgb; uLamp: Rgb; uLampColor: Rgb }; }
  /** Recomeça a lista de lâmpadas do quadro. */
  clear() { this.count = 0; this.u.uLamp.fill(0); }
  /** Posição e raio em pixels da tela. */
  lamp(x: number, y: number, radius: number, color: number, power: number) {
    if (this.count >= LAMPS || power <= 0.02) return;
    const i = this.count++ * 4;
    this.u.uLamp.set([x, y, radius, power], i);
    this.u.uLampColor.set([(color >> 16) / 255, ((color >> 8) & 255) / 255, (color & 255) / 255, 1], i);
  }
}

const MINI_W = 360, MINI_H = 195;
const pass = (name: string, fragment: string, resources: Record<string, unknown> = {}) => new Filter({ glProgram: GlProgram.from({ name, vertex, fragment }), resources });

/** Acabamento da imagem inteira. Os passes em miniatura custam pouco e dão um brilho largo e macio. */
export class FinishFilter extends Filter {
  private readonly minis = Array.from({ length: 5 }, (_, i) => RenderTexture.create(i < 3 ? { width: MINI_W, height: MINI_H } : { width: MINI_W / 4, height: Math.round(MINI_H / 4) }));
  private readonly bright = pass('claros', `
in vec2 vTextureCoord; in vec2 vUv; in vec2 vSpan;
out vec4 finalColor;
uniform sampler2D uTexture;
void main(void) {
  vec2 o = vSpan / vec2(${MINI_W}.0, ${MINI_H}.0) * 0.25;
  vec3 c = (texture(uTexture, vTextureCoord + o).rgb + texture(uTexture, vTextureCoord - o).rgb + texture(uTexture, vTextureCoord + vec2(o.x, -o.y)).rgb + texture(uTexture, vTextureCoord + vec2(-o.x, o.y)).rgb) * 0.25;
  float top = max(c.r, max(c.g, c.b));
  finalColor = vec4(c * smoothstep(0.5, 0.95, top), 1.0);
}`);
  private readonly blurs = ([[1, 0, MINI_W, MINI_H], [0, 1, MINI_W, MINI_H], [1, 0, MINI_W / 4, MINI_H / 4], [0, 1, MINI_W / 4, MINI_H / 4]] as const).map(([x, y, w, h], i) => pass(`borrar${i}`, `
in vec2 vUv;
out vec4 finalColor;
uniform sampler2D uTexture;
void main(void) {
  vec2 d = vec2(${(x / w).toFixed(6)}, ${(y / h).toFixed(6)});
  vec3 c = texture(uTexture, vUv).rgb * 0.227;
  c += (texture(uTexture, vUv + d * 1.385).rgb + texture(uTexture, vUv - d * 1.385).rgb) * 0.3162;
  c += (texture(uTexture, vUv + d * 3.231).rgb + texture(uTexture, vUv - d * 3.231).rgb) * 0.0703;
  finalColor = vec4(c, 1.0);
}`));
  /** Caminha do pixel até o astro somando a luz que nada tapou: torres e heróis recortam os raios. */
  private readonly rays = pass('raios', `
in vec2 vUv;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform vec2 uSun; uniform float uReach;
${noise}
void main(void) {
  vec2 step = (uSun - vUv) / 22.0, p = vUv + step * bayer4(gl_FragCoord.xy);
  vec3 sum = vec3(0.0);
  float w = 1.0;
  for (int i = 0; i < 22; i++) {
    vec2 far = (p - uSun) * vec2(1.85, 1.0);
    sum += texture(uTexture, p).rgb * w * (1.0 - smoothstep(0.03, 0.42, length(far)));
    p += step;
    w *= 0.985;
  }
  float fall = 1.0 - smoothstep(0.0, uReach, length((vUv - uSun) * vec2(1.85, 1.0)));
  finalColor = vec4(sum / 22.0 * fall, 1.0);
}`, { shaft: { uSun: { value: new Float32Array([0.7, 0.3]), type: 'vec2<f32>' }, uReach: { value: 1.15, type: 'f32' } } });

  /** Sem os passes extras, para aparelhos modestos. */
  lean = false;

  constructor() {
    super({
      glProgram: GlProgram.from({
        name: 'acabamento', vertex, fragment: `
in vec2 vTextureCoord;
in vec2 vUv;
in vec2 vSpan;
out vec4 finalColor;
uniform sampler2D uTexture; uniform sampler2D uSoft; uniform sampler2D uWide; uniform sampler2D uRays;
uniform float uTime; uniform float uHeat; uniform float uPain; uniform float uFade; uniform float uGlow; uniform float uShaft; uniform float uWet; uniform float uGround; uniform vec3 uShadow; uniform vec3 uLight;
${noise}
void main(void) {
  vec2 uv = vTextureCoord;
  float wave = sin(floor(vUv.y * 260.0) * 0.32 + uTime * 5.0) * 0.0011 * uHeat * smoothstep(0.85, 0.35, vUv.y);
  uv.x += wave;
  vec3 c = texture(uTexture, uv).rgb;
  vec3 glow = texture(uSoft, vUv).rgb * 0.42 + texture(uWide, vUv).rgb * 0.8;
  // Soma em tela: clareia sem estourar o que já é claro.
  c = 1.0 - (1.0 - min(c, 1.0)) * (1.0 - min(glow * uGlow, 0.9));
  c += texture(uRays, vUv).rgb * uShaft;
  float deep = (vUv.y - uGround) * 260.0;
  if (deep > 0.0 && uWet * uGlow > 0.0) {
    // Poças: a luz acima do chão escorre em faixas tremidas.
    vec2 px = floor(vUv * vec2(480.0, 260.0));
    float ripple = (vnoise(vec2(px.x * 0.05, px.y * 0.55 + uTime * 0.9)) - 0.5) * 0.02;
    float pool = smoothstep(0.38, 0.7, vnoise(vec2(px.x * 0.022, px.y * 0.12)));
    vec3 m = vec3(0.0);
    for (int i = 0; i < 4; i++) m += texture(uSoft, vec2(vUv.x + ripple * (1.0 + float(i) * 0.5), uGround - deep / 260.0 * (0.9 + float(i) * 0.75))).rgb;
    vec3 far = texture(uWide, vec2(vUv.x + ripple, uGround - deep / 260.0 * 1.6)).rgb;
    vec3 sheen = (m * 0.17 + far * 0.4) * uWet * mix(0.35, 1.0, pool) * smoothstep(0.0, 8.0, deep);
    // O espelho se comporta como película: chega perto do branco sem passar dele.
    c = 1.0 - (1.0 - min(c, 1.0)) * exp(-sheen * 1.1);
  }
  c = min(c, 1.0);
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(vec3(lum), c, 1.02);
  c += (uShadow - 0.1) * 0.22 * (1.0 - smoothstep(0.0, 0.45, lum));
  c *= mix(vec3(1.0), uLight * 1.08, 0.16 * smoothstep(0.35, 0.95, lum));
  c = mix(c, c * c * (3.0 - 2.0 * c), 0.36);
  vec2 q = vUv - vec2(0.5, 0.54);
  float v = 1.0 - smoothstep(0.3, 0.84, length(q * vec2(1.0, 0.96)));
  c *= mix(0.4, 1.0, v);
  c = mix(c, vec3(0.45, 0.02, 0.03), (1.0 - v) * uPain);
  c += (hash(floor(vUv * vec2(480.0, 260.0)) + floor(uTime * 12.0)) - 0.5) * 0.014;
  finalColor = vec4(clamp(c, 0.0, 1.0) * (1.0 - uFade), 1.0);
}` }),
      resources: {
        grade: {
          uTime: { value: 0, type: 'f32' }, uHeat: { value: 0, type: 'f32' }, uPain: { value: 0, type: 'f32' }, uFade: { value: 0, type: 'f32' },
          uGlow: { value: 1, type: 'f32' }, uShaft: { value: 0, type: 'f32' }, uWet: { value: 0, type: 'f32' }, uGround: { value: 0.8, type: 'f32' },
          uShadow: { value: new Float32Array([0.1, 0.1, 0.1]), type: 'vec3<f32>' }, uLight: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
        },
        uSoft: Texture.EMPTY.source, uWide: Texture.EMPTY.source, uRays: Texture.EMPTY.source,
      },
    });
    for (const m of this.minis) m.source.scaleMode = 'linear';
    this.resources.uSoft = this.minis[0].source;
    this.resources.uRays = this.minis[2].source;
    this.resources.uWide = this.minis[3].source;
  }

  override apply(system: FilterSystem, input: Texture, output: RenderSurface, clear: boolean): void {
    const [soft, spare, rays, wide, wideSpare] = this.minis, [across, down, wideAcross, wideDown] = this.blurs;
    if (!this.lean) {
      system.applyFilter(this.bright, input, soft, true);
      system.applyFilter(this.rays, soft, rays, true);
      system.applyFilter(across, soft, spare, true);
      system.applyFilter(down, spare, soft, true);
      system.applyFilter(wideAcross, soft, wideSpare, true);
      system.applyFilter(wideDown, wideSpare, wide, true);
    }
    system.applyFilter(this, input, output, clear);
  }

  /** Posição do astro na tela, de 0 a 1. */
  sun(x: number, y: number) { (this.rays.resources.shaft.uniforms.uSun as Rgb).set([x, y]); }
  get u() {
    return this.resources.grade.uniforms as { uTime: number; uHeat: number; uPain: number; uFade: number; uGlow: number; uShaft: number; uWet: number; uGround: number; uShadow: Rgb; uLight: Rgb };
  }
}

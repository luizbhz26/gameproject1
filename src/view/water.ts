// Água viva no chão: espelha a cena de verdade, ondula, abre anéis nos passos e cintila sob o astro.
import { Filter, GlProgram, RenderTexture, Texture, type Renderer } from 'pixi.js';
import { GROUND_Y, TILE, VIEW_H, VIEW_W } from '../art/scenery';
import { Pane } from './pane';
import { noise, vertex } from './shaders';

const RINGS = 14, DEPTH = VIEW_H - GROUND_Y;
const RING_LIFE = 1.5;

/** As ondas e os anéis, calculados à parte na resolução da arte. */
class SwellFilter extends Filter {
  constructor() {
    super({
      glProgram: GlProgram.from({
        name: 'ondas', vertex, fragment: `
in vec2 vUv;
out vec4 finalColor;
uniform sampler2D uMask;
uniform float uTime; uniform float uScroll; uniform float uWave; uniform vec4 uRing[${RINGS}];
${noise}
float swell(vec2 q) { return vnoise(vec2(q.x * 0.045 + uTime * 0.35, q.y * 0.4 - uTime * 0.55)) * 0.74 + vnoise(vec2(q.x * 0.11 - uTime * 0.5, q.y * 0.8 + uTime * 0.4)) * 0.26; }
void main(void) {
  vec2 p = floor(vUv * vec2(${VIEW_W}.0, ${DEPTH}.0)), q = vec2(p.x + uScroll, p.y);
  // No chão seco não há conta a fazer.
  if (texture(uMask, vec2(fract((q.x + 0.5) / ${TILE}.0), (p.y + 0.5) / ${DEPTH}.0)).r < 0.06) { finalColor = vec4(0.5, 0.0, 0.0, 1.0); return; }
  float slope = (swell(q) - swell(q + vec2(0.0, 1.4))) * uWave, crest = 0.0;
  for (int i = 0; i < ${RINGS}; i++) {
    vec4 r = uRing[i];
    if (r.w <= 0.0) continue;
    float gap = length((p + vec2(0.0, ${GROUND_Y}.0) - r.xy) * vec2(1.0, 2.7)) - r.z * 30.0;
    if (abs(gap) > 16.0) continue;
    float ring = exp(-abs(gap) * 0.3) * r.w * (1.0 - r.z / ${RING_LIFE.toFixed(1)});
    slope += sin(gap * 0.8) * ring * 0.34;
    crest = max(crest, ring * step(abs(gap), 1.0));
  }
  finalColor = vec4(slope * 0.5 + 0.5, crest, 0.0, 1.0);
}` }),
      resources: {
        swell: {
          uTime: { value: 0, type: 'f32' }, uScroll: { value: 0, type: 'f32' }, uWave: { value: 1, type: 'f32' },
          uRing: { value: new Float32Array(RINGS * 4), type: 'vec4<f32>', size: RINGS },
        },
        uMask: Texture.EMPTY.source,
      },
    });
  }
  get u() { return this.resources.swell.uniforms as { uTime: number; uScroll: number; uWave: number; uRing: Float32Array }; }
}

/** Aplicado ao cenário atrás dos personagens: o corpo deles nunca ondula, só o reflexo. */
export class WaterFilter extends Filter {
  /** Reflexos dos personagens, em pixels do mundo. */
  readonly figures: RenderTexture;
  private readonly rings: { x: number; y: number; age: number; power: number }[] = [];

  private readonly swell: SwellFilter;
  private readonly sheet: Pane;

  constructor() {
    const swell = new SwellFilter(), sheet = new Pane(swell, VIEW_W, DEPTH);
    const figures = RenderTexture.create({ width: VIEW_W, height: VIEW_H, scaleMode: 'nearest' });
    super({
      glProgram: GlProgram.from({
        name: 'agua', vertex, fragment: `
in vec2 vTextureCoord; in vec2 vUv; in vec2 vSpan;
out vec4 finalColor;
uniform sampler2D uTexture; uniform sampler2D uMask; uniform sampler2D uFigures; uniform sampler2D uSwell;
uniform float uTime; uniform float uScroll; uniform float uWave; uniform float uStretch; uniform float uSunX; uniform vec3 uCam; uniform vec3 uDeep; uniform vec3 uLight;
const vec2 VIEW = vec2(${VIEW_W}.0, ${VIEW_H}.0);
const vec2 PIVOT = vec2(${VIEW_W / 2}.0, ${GROUND_Y}.0);
vec3 scene(vec2 world) { return texture(uTexture, clamp(((world - PIVOT) * uCam.z + uCam.xy) / VIEW, 0.002, 0.998) * vSpan).rgb; }
void main(void) {
  vec4 base = texture(uTexture, vTextureCoord);
  finalColor = base;
  // Tudo é feito em pixels do mundo, para a água ter o mesmo grão do resto.
  vec2 p = floor((vUv * VIEW - uCam.xy) / uCam.z + PIVOT);
  float d = p.y - ${GROUND_Y}.0;
  if (d < 0.0 || d > ${DEPTH - 1}.0) return;
  vec2 q = vec2(p.x + uScroll, d);
  float m = texture(uMask, vec2(fract((q.x + 0.5) / ${TILE}.0), (d + 0.5) / ${DEPTH}.0)).r;
  if (m < 0.06) {
    vec4 dry = texture(uFigures, (p + 0.5) / VIEW);
    finalColor.rgb = base.rgb * (1.0 - dry.a * 0.13) + dry.rgb * 0.13;
    return;
  }
  float near = d / ${DEPTH}.0;
  // As ondas vêm prontas da folha: inclinação no vermelho, crista no verde.
  vec2 swell = texture(uSwell, (vec2(p.x, d) + 0.5) / vec2(VIEW.x, ${DEPTH}.0)).rg;
  float slope = uWave > 0.0 ? swell.r * 2.0 - 1.0 : 0.0, crest = swell.g;
  float dx = floor(slope * mix(9.0, 24.0, near) + 0.5), dy = floor(slope * 14.0 + 0.5);
  // O fundo aparece perto da câmera; longe, a água é quase só espelho.
  vec3 bed = mix(scene(vec2(p.x + 0.5 + floor(dx * 0.4), p.y + 0.5)) * 0.85, uDeep, 0.4);
  vec3 sky = scene(vec2(p.x + 0.5 + dx, ${GROUND_Y - 2}.5 - floor(d * uStretch) + dy));
  vec3 c = mix(bed, sky * 1.06, mix(0.9, 0.62, near));
  vec4 who = texture(uFigures, (p + 0.5 + vec2(dx, floor(dy * 0.3))) / VIEW);
  c = c * (1.0 - who.a * 0.6) + who.rgb * 0.56;
  if (uWave > 0.0) {
    // Cintilação: as cristas acendem numa trilha embaixo do astro, e mais raras fora dela.
    float path = exp(-abs(p.x - uSunX) / (16.0 + d * 0.9));
    float shine = step(0.17 - path * 0.12, slope);
    c += uLight * shine * (0.16 + path * 0.5);
    c *= 1.0 - 0.2 * step(slope, -0.13);
    c += uLight * crest * 0.75;
    // A beira respira: um fio claro avança e recua.
    float lap = 0.2 + 0.09 * sin(uTime * 1.3 + q.x * 0.07) + 0.05 * sin(uTime * 0.7 - q.x * 0.19);
    c += uLight * 0.26 * step(m, lap) * step(lap - 0.13, m);
  }
  finalColor.rgb = mix(base.rgb, min(c, vec3(1.0)), smoothstep(0.04, 0.16, m));
}` }),
      resources: {
        water: {
          uTime: { value: 0, type: 'f32' }, uScroll: { value: 0, type: 'f32' }, uWave: { value: 1, type: 'f32' }, uStretch: { value: 2, type: 'f32' }, uSunX: { value: 0, type: 'f32' },
          uCam: { value: new Float32Array([0, 0, 1]), type: 'vec3<f32>' }, uDeep: { value: new Float32Array(3), type: 'vec3<f32>' }, uLight: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' },
        },
        uMask: Texture.EMPTY.source, uFigures: figures.source, uSwell: sheet.target.source,
      },
    });
    this.figures = figures;
    this.swell = swell;
    this.sheet = sheet;
  }

  get u() {
    return this.resources.water.uniforms as { uTime: number; uScroll: number; uWave: number; uStretch: number; uSunX: number; uCam: Float32Array; uDeep: Float32Array; uLight: Float32Array };
  }
  /** Nova cena: outra forma de água, sem os anéis da anterior. */
  fill(mask: Texture) { this.resources.uMask = this.swell.resources.uMask = mask.source; this.rings.length = 0; }
  ring(x: number, y: number, power: number) {
    if (this.rings.length >= RINGS) this.rings.shift();
    this.rings.push({ x, y, age: 0, power });
  }
  /** Os anéis envelhecem e andam junto com o chão. */
  flow(dt: number, moved: number) {
    const { uRing } = this.swell.u;
    uRing.fill(0);
    for (const r of this.rings) { r.age += dt; r.x -= moved; }
    while (this.rings.length && this.rings[0].age > RING_LIFE) this.rings.shift();
    this.rings.forEach((r, i) => { if (r.age < RING_LIFE) uRing.set([r.x, r.y, r.age, r.power], i * 4); });
  }
  /** Redesenha a folha das ondas. */
  paint(renderer: Renderer) {
    const { uTime, uScroll, uWave } = this.u;
    if (uWave <= 0) return;
    Object.assign(this.swell.u, { uTime, uScroll, uWave });
    this.sheet.paint(renderer);
  }
}

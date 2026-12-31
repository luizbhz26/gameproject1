import { Filter, GlProgram } from 'pixi.js';

export const vertex = `
in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vUv;
out vec2 vSpan;
uniform vec4 uInputSize;
uniform vec4 uOutputFrame;
uniform vec4 uOutputTexture;
void main(void) {
  vec2 position = aPosition * uOutputFrame.zw + uOutputFrame.xy;
  position.x = position.x * (2.0 / uOutputTexture.x) - 1.0;
  position.y = position.y * (2.0 * uOutputTexture.z / uOutputTexture.y) - uOutputTexture.z;
  gl_Position = vec4(position, 0.0, 1.0);
  vTextureCoord = aPosition * (uOutputFrame.zw * uInputSize.zw);
  vUv = aPosition;
  vSpan = uOutputFrame.zw * uInputSize.zw;
}`;

export const noise = `
float hash(vec2 p) { p = fract(p * vec2(123.34, 345.45)); p += dot(p, p + 34.345); return fract(p.x * p.y); }
float vnoise(vec2 p) {
  vec2 i = floor(p), f = fract(p);
  f = f * f * (3.0 - 2.0 * f);
  return mix(mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x), mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x), f.y);
}
float bayer2(vec2 a) { a = floor(a); return fract(a.x / 2.0 + a.y * a.y * 0.75); }
float bayer4(vec2 a) { return bayer2(0.5 * a) * 0.25 + bayer2(a); }`;

/** Névoa em pixels pontilhados, que rola junto com a câmera na profundidade indicada. */
export class FogFilter extends Filter {
  constructor(seed: number) {
    super({
      glProgram: GlProgram.from({
        name: 'nevoa', vertex, fragment: `
in vec2 vUv;
out vec4 finalColor;
uniform float uTime; uniform float uScroll; uniform float uSeed; uniform float uDensity; uniform vec3 uColor; uniform vec2 uBand;
${noise}
void main(void) {
  vec2 px = floor(vUv * vec2(480.0, 260.0));
  float y = px.y / 260.0;
  float band = smoothstep(uBand.x, uBand.y, y) * (1.0 - smoothstep(uBand.y, uBand.y + 0.28, y));
  // Fora da faixa não há névoa nem conta a fazer.
  if (band < 0.01) { finalColor = vec4(0.0); return; }
  vec2 p = vec2((px.x + floor(uScroll)) / 95.0, px.y / 30.0);
  float t = uTime * 0.09;
  float warp = vnoise(p * 0.7 + vec2(t, uSeed));
  float n = vnoise(p + vec2(t * 1.7 + uSeed, warp * 1.6)) * 0.6 + vnoise(p * 2.3 + vec2(-t * 1.2, uSeed + warp)) * 0.4;
  float a = clamp((n * 1.5 - 0.32) * band * uDensity, 0.0, 0.85);
  a = floor(a * 18.0 + bayer4(px)) / 18.0;
  finalColor = vec4(uColor * a, a);
}` }),
      resources: { fog: {
        uTime: { value: 0, type: 'f32' }, uScroll: { value: 0, type: 'f32' }, uSeed: { value: seed, type: 'f32' }, uDensity: { value: 0.5, type: 'f32' },
        uColor: { value: new Float32Array([1, 1, 1]), type: 'vec3<f32>' }, uBand: { value: new Float32Array([0.4, 0.8]), type: 'vec2<f32>' },
      } },
    });
  }
  get u() { return this.resources.fog.uniforms as { uTime: number; uScroll: number; uDensity: number; uColor: Float32Array; uBand: Float32Array }; }
}

/** Chuva fina em três profundidades, com respingos no chão. */
export class RainFilter extends Filter {
  constructor() {
    super({
      glProgram: GlProgram.from({
        name: 'chuva', vertex, fragment: `
in vec2 vUv;
out vec4 finalColor;
uniform float uTime; uniform float uScroll; uniform vec3 uColor;
${noise}
void main(void) {
  vec2 px = floor(vUv * vec2(480.0, 260.0));
  float a = 0.0;
  for (int i = 0; i < 3; i++) {
    float f = float(i), near = 1.0 + f * 0.7;
    float x = floor(px.x + px.y * 0.16 + uScroll * (0.5 + f * 0.5));
    float gap = 5.0 + f * 6.0, col = floor(x / gap);
    float at = floor(hash(vec2(col, f + 3.0)) * gap);
    float y = px.y - uTime * (260.0 + 130.0 * f) + hash(vec2(col, f)) * 400.0;
    float len = 90.0 + 40.0 * f, seg = floor(y / len);
    float drop = step(fract(y / len), 0.09 + 0.05 * f) * step(hash(vec2(col, seg)), 0.55);
    a += drop * step(abs(mod(x, gap) - at), 0.5) * (0.13 + 0.07 * f);
  }
  // Cada respingo é um anel de poucos pixels que abre e some.
  float ground = px.y - 205.0;
  if (ground > 0.0) {
    vec2 size = vec2(15.0, 7.0), p = vec2(px.x + floor(uScroll), ground), cell = floor(p / size);
    float t = uTime * 1.7 + hash(cell) * 7.0, k = fract(t), pick = hash(cell + floor(t) * 1.7);
    vec2 q = p - (cell + 0.5) * size - vec2((pick - 0.5) * 6.0, 0.0);
    float r = length(q * vec2(1.0, 2.4));
    a += step(pick, 0.5) * step(abs(r - k * 6.0), 0.7) * (1.0 - k) * 0.42;
  }
  a = min(a, 0.6);
  finalColor = vec4(uColor * a, a * 0.6);
}` }),
      resources: { rain: { uTime: { value: 0, type: 'f32' }, uScroll: { value: 0, type: 'f32' }, uColor: { value: new Float32Array([0.75, 0.88, 0.8]), type: 'vec3<f32>' } } },
    });
  }
  get u() { return this.resources.rain.uniforms as { uTime: number; uScroll: number }; }
}

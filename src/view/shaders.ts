import { Filter, GlProgram } from 'pixi.js';

const vertex = `
in vec2 aPosition;
out vec2 vTextureCoord;
out vec2 vUv;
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
}`;

const noise = `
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
  vec2 p = vec2((px.x + floor(uScroll)) / 95.0, px.y / 30.0);
  float t = uTime * 0.09;
  float warp = vnoise(p * 0.7 + vec2(t, uSeed));
  float n = vnoise(p + vec2(t * 1.7 + uSeed, warp * 1.6)) * 0.6 + vnoise(p * 2.3 + vec2(-t * 1.2, uSeed + warp)) * 0.4;
  float y = px.y / 260.0;
  float band = smoothstep(uBand.x, uBand.y, y) * (1.0 - smoothstep(uBand.y, uBand.y + 0.28, y));
  float a = clamp((n * 1.5 - 0.32) * band * uDensity, 0.0, 0.85);
  a = floor(a * 7.0 + bayer4(px)) / 7.0;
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

/** Acabamento: calor, vinheta, contraste e granulação. */
export class GradeFilter extends Filter {
  constructor() {
    super({
      glProgram: GlProgram.from({
        name: 'acabamento', vertex, fragment: `
in vec2 vTextureCoord;
in vec2 vUv;
out vec4 finalColor;
uniform sampler2D uTexture;
uniform float uTime; uniform float uHeat; uniform float uPain; uniform float uFade;
${noise}
void main(void) {
  vec2 uv = vTextureCoord;
  float wave = sin(floor(vUv.y * 260.0) * 0.32 + uTime * 5.0) * 0.0011 * uHeat * smoothstep(0.85, 0.35, vUv.y);
  uv.x += wave;
  vec3 c = texture(uTexture, uv).rgb;
  float lum = dot(c, vec3(0.3, 0.59, 0.11));
  c = mix(c, vec3(lum), 0.12);
  c = c * (1.06 + 0.1 * lum) - 0.012;
  vec2 q = vUv - 0.5;
  float v = 1.0 - smoothstep(0.32, 0.86, length(q * vec2(1.05, 1.0)));
  c *= mix(0.34, 1.0, v);
  c = mix(c, vec3(0.45, 0.02, 0.03), (1.0 - v) * uPain);
  c += (hash(floor(vUv * vec2(480.0, 260.0)) + floor(uTime * 12.0)) - 0.5) * 0.022;
  finalColor = vec4(clamp(c, 0.0, 1.0) * (1.0 - uFade), 1.0);
}` }),
      resources: { grade: {
        uTime: { value: 0, type: 'f32' }, uHeat: { value: 0, type: 'f32' }, uPain: { value: 0, type: 'f32' }, uFade: { value: 0, type: 'f32' },
      } },
    });
  }
  get u() { return this.resources.grade.uniforms as { uTime: number; uHeat: number; uPain: number; uFade: number }; }
}

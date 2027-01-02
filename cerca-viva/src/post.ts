// Luz e acabamento em WebGL. Tudo é calculado na resolução do pixel art, então é leve até em celular.
import { GROUND, H } from './art/scene';

export interface Look { fog: number; fogColor: number; wet: number; night: number; rays: number; sun: [number, number]; sunColor: number; scroll: number; time: number; grade: number }
const VERT = '#version 300 es\nin vec2 p;out vec2 uv;void main(){uv=p*.5+.5;gl_Position=vec4(p,0,1);}';
const BLUR = `#version 300 es
precision mediump float;in vec2 uv;out vec4 o;uniform sampler2D a,b;uniform vec2 d;uniform float first;
vec3 s(vec2 p){vec3 c=texture(a,p).rgb;if(first>.5){float l=max(c.r,max(c.g,c.b));c=c*smoothstep(.72,1.,l)*.7+texture(b,p).rgb*.5;}return c;}
void main(){vec3 c=s(uv)*.2;c+=(s(uv+d)+s(uv-d))*.17;c+=(s(uv+d*2.)+s(uv-d*2.))*.12;c+=(s(uv+d*3.)+s(uv-d*3.))*.07;c+=(s(uv+d*4.5)+s(uv-d*4.5))*.04;o=vec4(c,1);}`;
const FINAL = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;
uniform sampler2D a,b,g;uniform vec2 res,sun;uniform vec3 fogC,sunC;uniform float fog,wet,night,rays,scroll,time,grade;
float h(vec2 p){p=fract(p*vec2(123.34,456.21));p+=dot(p,p+45.32);return fract(p.x*p.y);}
float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);return mix(mix(h(i),h(i+vec2(1,0)),f.x),mix(h(i+vec2(0,1)),h(i+vec2(1,1)),f.x),f.y);}
float fbm(vec2 p){return n(p)*.55+n(p*2.1+7.)*.3+n(p*4.3+3.)*.15;}
float dith(vec2 p){ivec2 q=ivec2(p)&3;int m[16]=int[16](0,8,2,10,12,4,14,6,3,11,1,9,15,7,13,5);return (float(m[q.y*4+q.x])+.5)/16.;}
vec3 tex(sampler2D t,vec2 p){return texture(t,vec2(p.x/res.x,1.-p.y/res.y)).rgb;}
void main(){
  vec2 p=vec2(uv.x*res.x,(1.-uv.y)*res.y);p=floor(p)+.5;float d=dith(p),G=${GROUND}.+7.;
  vec3 c=tex(a,p);
  // Asfalto molhado: o cenário refletido, tremido e quebrado em poças presas ao chão.
  if(wet>0.&&p.y>G){
    float k=(p.y-G)/(res.y-G),w=fbm(vec2((p.x+scroll)*.022,p.y*.085));
    float pud=smoothstep(.5-wet*.14,.6,w+(d-.5)*.05);
    float rip=sin(p.y*1.3+time*3.)*(.6+k*2.)+sin((p.x+scroll)*.3+time*2.)*.5;
    vec2 q=vec2(p.x+rip,G-(p.y-G)*1.9-2.);
    vec3 r=tex(a,q)*.8+tex(b,vec2(q.x,p.y))*.5;
    c=mix(c,r*vec3(.82,.95,1.),pud*wet*(.72-k*.3));
    c+=step(.992,h(floor(vec2((p.x+scroll)*.5,p.y))+floor(time*9.)))*pud*wet*.3;
  }
  vec3 l=tex(b,p);
  // À noite o ambiente escurece e as luzes revelam de novo a cor das coisas.
  c=c*(1.+night*.3)*(1.+l*(1.1+night*1.5))+l*l*.16;
  // Raios de sol barrados pelos prédios.
  if(rays>0.&&p.y<res.y-8.){vec2 s=sun;vec2 st=(s-p)/14.;vec2 q=p+st*d;float v=0.;for(int i=0;i<14;i++){vec3 t=tex(a,q);v+=smoothstep(.74,.95,dot(t,vec3(.35,.5,.15)))*(1.-float(i)/20.);q+=st;}
    c+=sunC*floor(v/14.*rays*8.+d)/8.*.42*smoothstep(1.1,.1,length((p-s)/res.x));}
  // Névoa em lençóis que passam, pontilhada para continuar sendo pixel art.
  float band=exp(-pow((p.y-${GROUND}.+10.)/46.,2.)),f=fbm(vec2((p.x+scroll*.8)*.012+time*.045,p.y*.03-time*.012));
  float amt=clamp(fog*(band*.75+.3)*smoothstep(.22,.75,f),0.,.85);
  c=mix(c,fogC,floor(amt*9.+d)/9.);
  c+=texture(g,vec2(uv.x,uv.y)).rgb*(.42+night*.3);
  // Cor final: sombras frias, luzes quentes, contraste e bordas mais fechadas.
  c=clamp(c,0.,1.);float y=dot(c,vec3(.3,.59,.11));c=mix(c,c*c*(3.-2.*c),.3);c=mix(vec3(y),c,1.1);
  c+=mix(vec3(-.012,.004,.024),vec3(.03,.012,-.02),smoothstep(.15,.8,y))*grade;
  vec2 e=uv-.5;c*=1.-dot(e,e)*.62;
  o=vec4(c,1);
}`;
// Amplia com pixels do mesmo tamanho em qualquer tela, sem serrilhado irregular.
const UP = `#version 300 es
precision highp float;in vec2 uv;out vec4 o;uniform sampler2D a;uniform vec2 res,out_;
void main(){vec2 k=max(out_/res,vec2(1)),p=uv*res,f=fract(p);f=clamp(f*k,0.,.5)+clamp((f-1.)*k+.5,0.,.5);o=vec4(texture(a,(floor(p)+f)/res).rgb,1);}`;
const rgb = (c: number): [number, number, number] => [(c >> 16) / 255, ((c >> 8) & 255) / 255, (c & 255) / 255];

export class Post {
  ok = false;
  private gl!: WebGL2RenderingContext; private blur!: WebGLProgram; private fin!: WebGLProgram; private up!: WebGLProgram; private tex: WebGLTexture[] = []; private fb: WebGLFramebuffer[] = []; private W = 0; private loc = new Map<string, WebGLUniformLocation | null>();
  constructor(readonly el: HTMLCanvasElement) {
    const gl = el.getContext('webgl2', { alpha: false, antialias: false, powerPreference: 'high-performance' });
    if (!gl) return;
    this.gl = gl;
    el.addEventListener('webglcontextlost', (e) => { e.preventDefault(); this.ok = false; });
    el.addEventListener('webglcontextrestored', () => this.init());
    this.init();
  }
  private init() {
    const gl = this.gl;
    const make = (src: string) => {
      const p = gl.createProgram()!;
      for (const [t, s] of [[gl.VERTEX_SHADER, VERT], [gl.FRAGMENT_SHADER, src]] as const) { const x = gl.createShader(t)!; gl.shaderSource(x, s); gl.compileShader(x); if (!gl.getShaderParameter(x, gl.COMPILE_STATUS)) console.error(gl.getShaderInfoLog(x)); gl.attachShader(p, x); }
      gl.bindAttribLocation(p, 0, 'p'); gl.linkProgram(p);
      return gl.getProgramParameter(p, gl.LINK_STATUS) ? p : null;
    };
    const a = make(BLUR), b = make(FINAL), c = make(UP);
    if (!a || !b || !c) return;
    this.blur = a; this.fin = b; this.up = c; this.loc.clear();
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer()); gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW); gl.enableVertexAttribArray(0); gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
    this.tex = [0, 1, 2, 3, 4].map((i) => { const t = gl.createTexture()!; gl.bindTexture(gl.TEXTURE_2D, t); const f = i < 2 ? gl.NEAREST : gl.LINEAR; gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, f); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE); return t; });
    this.fb = [0, 1, 2].map(() => gl.createFramebuffer()!);
    gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, true);
    this.W = 0; this.ok = true;
  }
  private u(p: WebGLProgram, n: string) { const k = (p === this.fin ? 'f' : p === this.up ? 'u' : 'b') + n; if (!this.loc.has(k)) this.loc.set(k, this.gl.getUniformLocation(p, n)); return this.loc.get(k)!; }
  render(scene: HTMLCanvasElement, light: HTMLCanvasElement, v: Look) {
    const gl = this.gl, W = scene.width, w2 = W >> 1, h2 = H >> 1, bind = (unit: number, t: WebGLTexture) => { gl.activeTexture(gl.TEXTURE0 + unit); gl.bindTexture(gl.TEXTURE_2D, t); };
    if (W !== this.W) {
      this.W = W;
      for (const i of [0, 1, 2]) { bind(0, this.tex[2 + i]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, i < 2 ? w2 : W, i < 2 ? h2 : H, 0, gl.RGBA, gl.UNSIGNED_BYTE, null); gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[i]); gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, this.tex[2 + i], 0); }
    }
    bind(0, this.tex[0]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, scene);
    bind(1, this.tex[1]); gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, light);
    const b = this.blur, f = this.fin;
    gl.useProgram(b); gl.viewport(0, 0, w2, h2); gl.uniform1i(this.u(b, 'b'), 1); gl.uniform1i(this.u(b, 'a'), 0);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[0]); gl.uniform2f(this.u(b, 'd'), 1.5 / w2, 0); gl.uniform1f(this.u(b, 'first'), 1); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[1]); bind(0, this.tex[2]); gl.uniform2f(this.u(b, 'd'), 0, 1.5 / h2); gl.uniform1f(this.u(b, 'first'), 0); gl.drawArrays(gl.TRIANGLES, 0, 3);
    gl.bindFramebuffer(gl.FRAMEBUFFER, this.fb[2]); gl.viewport(0, 0, W, H); gl.useProgram(f); bind(0, this.tex[0]); bind(2, this.tex[3]);
    gl.uniform1i(this.u(f, 'a'), 0); gl.uniform1i(this.u(f, 'b'), 1); gl.uniform1i(this.u(f, 'g'), 2); gl.uniform2f(this.u(f, 'res'), W, H); gl.uniform2f(this.u(f, 'sun'), ...v.sun);
    gl.uniform3f(this.u(f, 'fogC'), ...rgb(v.fogColor)); gl.uniform3f(this.u(f, 'sunC'), ...rgb(v.sunColor));
    for (const k of ['fog', 'wet', 'night', 'rays', 'scroll', 'time', 'grade'] as const) gl.uniform1f(this.u(f, k), v[k]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    const c = this.up;
    gl.bindFramebuffer(gl.FRAMEBUFFER, null); gl.viewport(0, 0, this.el.width, this.el.height); gl.useProgram(c); bind(0, this.tex[4]);
    gl.uniform1i(this.u(c, 'a'), 0); gl.uniform2f(this.u(c, 'res'), W, H); gl.uniform2f(this.u(c, 'out_'), this.el.width, this.el.height); gl.drawArrays(gl.TRIANGLES, 0, 3);
  }
}

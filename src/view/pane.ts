import { RenderTexture, Sprite, Texture, type Filter, type Renderer } from 'pixi.js';

/** Um efeito calculado na resolução da arte, e não na da tela: nove vezes menos pontos para o mesmo desenho. */
export class Pane {
  readonly target: RenderTexture;
  private readonly quad = new Sprite(Texture.WHITE);

  constructor(filter: Filter, w: number, h: number) {
    this.target = RenderTexture.create({ width: w, height: h, scaleMode: 'nearest', antialias: false });
    this.quad.setSize(w, h);
    this.quad.filters = [filter];
  }
  paint(renderer: Renderer) { renderer.render({ container: this.quad, target: this.target, clear: true, clearColor: [0, 0, 0, 0] }); }
}

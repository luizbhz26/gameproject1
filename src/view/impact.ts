// Peso dos golpes na câmera: tremor suave e clarões contados. Anda em tempo real, mesmo com a cena congelada.

/** Deslocamento máximo da câmera, em pixels da cena. */
const REACH = 7;
/** Trauma perdido por segundo. */
const DECAY = 1.7;

/** O tremor cai com o quadrado do trauma: os golpes fracos somem logo e os fortes se assentam devagar. */
export class Shake {
  x = 0;
  y = 0;
  private trauma = 0;
  private t = 0;

  /** `px` é a força no auge. Golpes sobrepostos ficam com o maior: somar faria a luta inteira tremer. */
  hit(px: number) { this.trauma = Math.max(this.trauma, Math.min(1, Math.sqrt(Math.max(0, px) / REACH))); }

  update(real: number, strength: number) {
    if (!this.trauma) return;
    this.trauma = Math.max(0, this.trauma - DECAY * real);
    this.t = this.trauma ? this.t + real : 0;
    const force = REACH * this.trauma ** 2 * strength, { t } = this;
    // Duas ondas por eixo, fora de compasso, para o balanço não parecer uma mola.
    this.x = force * (Math.cos(t * 47) * 0.7 + Math.sin(t * 71) * 0.3);
    this.y = force * 0.6 * (Math.sin(t * 59) * 0.7 + Math.cos(t * 83) * 0.3);
  }
}

/** No máximo três clarões fortes por segundo (WCAG 2.3.1); os demais viram um brilho leve. */
export class FlashLimit {
  private readonly recent: number[] = [];
  private static readonly FAINT = 0.08;

  /** Devolve a força permitida para um clarão em `now`, em segundos. */
  allow(alpha: number, now: number): number {
    if (alpha <= FlashLimit.FAINT) return alpha;
    while (this.recent.length && now - this.recent[0] >= 1) this.recent.shift();
    if (this.recent.length >= 3) return FlashLimit.FAINT;
    this.recent.push(now);
    return alpha;
  }
}

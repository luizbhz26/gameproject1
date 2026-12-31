// Janela de som e imagem: equilibra os volumes e escolhe a qualidade da cena.
import type { Channel, Sound } from './audio/sound';

const ROWS: [Channel, string][] = [['music', 'Música'], ['place', 'Ambiente'], ['effects', 'Efeitos']];

export type Quality = 'auto' | 'high' | 'light';
const KEY = 'gameproject1.quality';
const QUALITIES: [Quality, string][] = [['auto', 'Automática'], ['high', 'Alta'], ['light', 'Leve']];
let quality: Quality | undefined;
export function readQuality(): Quality {
  if (quality) return quality;
  try { const raw = localStorage.getItem(KEY); quality = QUALITIES.find(([q]) => q === raw)?.[0]; } catch { /* sem armazenamento */ }
  return (quality ??= 'auto');
}

export const speaker = (on: boolean) => `<svg viewBox="0 0 12 12" width="24" height="24" shape-rendering="crispEdges" fill="currentColor" aria-hidden="true">
  <path d="M1 4h2v4H1zM3 3h1v6H3zM4 2h1v8H4zM5 1h1v10H5z"/>${on ? '<path d="M7 4h1v4H7zM9 2h1v1H9zM10 3h1v6h-1zM9 9h1v1H9z"/>' : '<path d="M7 4h1v1H7zM8 5h1v1H8zM9 6h1v1H9zM10 7h1v1h-1zM10 4h1v1h-1zM9 5h1v1H9zM8 6h1v1H8zM7 7h1v1H7z"/>'}</svg>`;

export function openMixer(sound: Sound, onChange: () => void, onQuality: (q: Quality) => void) {
  const box = document.getElementById('sound') as HTMLDialogElement;
  box.innerHTML = `<div class="tree-head"><h2 id="sound-name">Som e imagem</h2><button type="button" id="sound-close">Fechar</button></div>
    <button type="button" id="sound-on"></button>
    ${ROWS.map(([id, name]) => `<label class="fader"><span>${name}</span><input type="range" min="0" max="100" id="s-${id}" value="${Math.round(sound.mix[id] * 100)}"><output for="s-${id}"></output></label>`).join('')}
    <h3 id="quality-name">Qualidade da imagem</h3>
    <div class="tabs" role="group" aria-labelledby="quality-name">${QUALITIES.map(([q, name]) => `<button type="button" data-q="${q}">${name}</button>`).join('')}</div>
    <p class="lore">A automática reduz luzes e chuva se o aparelho não acompanhar.</p>`;
  const choices = [...box.querySelectorAll<HTMLButtonElement>('[data-q]')];
  const mark = () => { for (const b of choices) b.setAttribute('aria-pressed', String(b.dataset.q === readQuality())); };
  for (const b of choices) b.onclick = () => {
    quality = b.dataset.q as Quality;
    try { localStorage.setItem(KEY, quality); } catch { /* sem armazenamento */ }
    onQuality(quality);
    mark();
  };
  mark();
  const toggle = document.getElementById('sound-on')!;
  const draw = () => {
    toggle.textContent = sound.mix.on ? 'Silenciar tudo' : 'Ligar o som';
    toggle.classList.toggle('go', !sound.mix.on);
    for (const [id] of ROWS) {
      const input = document.getElementById(`s-${id}`) as HTMLInputElement;
      input.disabled = !sound.mix.on;
      input.nextElementSibling!.textContent = `${input.value}%`;
    }
    onChange();
  };
  toggle.onclick = () => { sound.setMix({ on: !sound.mix.on }); draw(); };
  document.getElementById('sound-close')!.onclick = () => box.close();
  for (const [id] of ROWS) {
    const input = document.getElementById(`s-${id}`) as HTMLInputElement;
    input.oninput = () => { sound.setMix({ [id]: Number(input.value) / 100 }); draw(); };
    // Uma amostra do volume novo, ao soltar.
    if (id === 'effects') input.onchange = () => sound.play({ name: 'blade' });
  }
  draw();
  box.showModal();
}

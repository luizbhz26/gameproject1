// Aplica um HTML novo mexendo só no que mudou: foco, rolagem e cliques em andamento sobrevivem.
function sync(from: Element, to: Element) {
  for (const a of [...from.attributes]) if (!to.hasAttribute(a.name)) from.removeAttribute(a.name);
  for (const a of [...to.attributes]) if (from.getAttribute(a.name) !== a.value) from.setAttribute(a.name, a.value);
  if (from instanceof HTMLInputElement && from.type === 'checkbox') from.checked = to.hasAttribute('checked');
  const kids = [...to.childNodes];
  while (from.childNodes.length > kids.length) from.lastChild!.remove();
  kids.forEach((k, i) => {
    const old = from.childNodes[i];
    if (!old) from.append(k);
    else if (old.nodeType !== k.nodeType || old.nodeName !== k.nodeName || (old as Element).id !== (k as Element).id) old.replaceWith(k);
    else if (k.nodeType === 3) { if (old.nodeValue !== k.nodeValue) old.nodeValue = k.nodeValue; } else if (k instanceof Element) sync(old as Element, k);
  });
}
const seen = new WeakMap<Element, string>();
export function morph(el: Element, html: string) {
  if (seen.get(el) === html) return;
  seen.set(el, html);
  const t = document.createElement('template'); t.innerHTML = `<div>${html}</div>`;
  const next = t.content.firstElementChild!;
  for (const a of [...el.attributes]) next.setAttribute(a.name, a.value);
  sync(el, next);
  for (const s of el.querySelectorAll('select')) if (s !== document.activeElement && s.dataset.v) s.value = s.dataset.v;
}

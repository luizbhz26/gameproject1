const UNITS = ['', ' mil', ' mi', ' bi', ' tri', ' qua'];

/** 1234567 → "1,23 mi" */
export function compact(value: number): string {
  if (value < 1000) return String(Math.round(value));
  const tier = Math.floor(Math.log10(value) / 3 + 1e-9);
  if (tier >= UNITS.length) return value.toExponential(2).replace('.', ',').replace('e+', 'e');
  const scaled = value / 1000 ** tier;
  return scaled.toLocaleString('pt-BR', { maximumFractionDigits: scaled < 10 ? 2 : scaled < 100 ? 1 : 0 }) + UNITS[tier];
}

/** Espera curta, para botões: "40 s", "3 min", "2 h". Além de um dia não ajuda a decidir. */
export function wait(seconds: number): string {
  if (seconds < 60) return `${Math.max(1, Math.ceil(seconds))} s`;
  if (seconds < 3600) return `${Math.ceil(seconds / 60)} min`;
  return seconds < 86_400 ? `${Math.ceil(seconds / 3600)} h` : '';
}

export function duration(seconds: number): string {
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min`;
  const rest = minutes % 60;
  return `${Math.floor(minutes / 60)} h${rest ? ` ${rest} min` : ''}`;
}

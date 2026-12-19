/** Hours as a short duration: 45m, 6.5h, 2.3d. Zero or less means "no timed completions". */
export function formatHours(hours) {
  const h = Number(hours) || 0;
  if (h <= 0) return '—';
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m`;
  if (h < 48) return `${h < 10 ? h.toFixed(1) : Math.round(h)}h`;
  return `${(h / 24).toFixed(1)}d`;
}

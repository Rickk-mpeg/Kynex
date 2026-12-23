export function targets(current: number, previous = 0, milestone = 0) {
  const floor = Math.max(current, previous, milestone);
  if (!previous && !milestone && current < 7) return [7, 14, 21];
  const options =
    floor < 30
      ? [7 * (Math.floor(floor / 7) + 1), 30, 60]
      : floor < 60
        ? [60, 90, 120]
        : [
            30 * (Math.floor(floor / 30) + 1),
            30 * (Math.floor(floor / 30) + 2),
            30 * (Math.floor(floor / 30) + 4),
          ];
  return [...new Set(options)].filter((n) => n > floor).sort((a, b) => a - b);
}
export function goalProgress(current: number, target: number) {
  return {
    percent:
      target > 0
        ? Math.min(current >= target ? 100 : 99, Math.max(0, Math.round((current * 100) / target)))
        : 0,
    left: Math.max(0, target - current),
  };
}

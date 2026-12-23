function mix(a: string, b: string, t: number) {
  return (
    '#' +
    [1, 3, 5]
      .map((i) => {
        const x = parseInt(a.slice(i, i + 2), 16),
          y = parseInt(b.slice(i, i + 2), 16);
        return Math.round(x + (y - x) * t)
          .toString(16)
          .padStart(2, '0');
      })
      .join('')
      .toUpperCase()
  );
}
export function flameColor(day: number) {
  const n = Math.max(0, Math.floor(day || 0)),
    red = '#FF4141',
    purple = '#AF56FF',
    gold = '#FFBA18';
  if (n <= 30) return '#FFE451';
  if (n <= 60) return red;
  if (n < 100) return mix(red, purple, (n - 60) / 40);
  if (n < 150) return purple;
  if (n >= 1000) return gold;
  return mix(purple, gold, (1 + Math.floor((n - 150) / 50)) / 18);
}

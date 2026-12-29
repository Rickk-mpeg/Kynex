import { tokens } from './tokens.ts';
export function layout(width: number, fontScale: number) {
  const inset = width < 390 ? 12 : 24;
  const content = Math.min(width, tokens.maxWidth) - inset * 2;
  const cell = Math.max(tokens.minTarget, Math.ceil(32 * fontScale));
  return { inset, stack: content < 340 * fontScale, cell, calendar: Math.max(content, cell * 7) };
}

import { useState, useMemo } from 'react';
import Svg, { Polyline, Circle, Rect } from 'react-native-svg';
import { Body } from '../ui/kit';
import { Choice, Actions } from '../strength/parts';
import type { Fix } from './track';

export function Route({ points }: { points: Fix[] }) {
  const [focus, choose] = useState(false);
  const lines = useMemo(() => {
    const visible = focus ? points.slice(-30) : points;
    const origin = visible[0];
    if (!origin) return [];
    const rad = Math.PI / 180;
    let minX = 0,
      maxX = 0,
      minY = 0,
      maxY = 0;
    const coords = [];
    for (const p of visible) {
      const x = (((p.lon - origin.lon + 540) % 360) - 180) * Math.cos(origin.lat * rad),
        y = origin.lat - p.lat;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
      minY = Math.min(minY, y);
      maxY = Math.max(maxY, y);
      coords.push({ x, y, split: p.split });
    }
    const scale = Math.min(
      278 / Math.max(maxX - minX, 0.0001),
      158 / Math.max(maxY - minY, 0.0001),
    );
    const sections: number[][][] = [];
    for (const p of coords) {
      if (p.split || !sections.length) sections.push([]);
      sections
        .at(-1)!
        .push([160 + (p.x - (minX + maxX) / 2) * scale, 100 + (p.y - (minY + maxY) / 2) * scale]);
    }
    return sections;
  }, [focus, points]);
  const start = lines[0]?.[0],
    end = lines.at(-1)?.at(-1);
  if (!start || !end) return <Body>Aguardando um ponto preciso para traçar o percurso.</Body>;
  return (
    <>
      <Svg
        width="100%"
        height={200}
        viewBox="0 0 320 200"
        accessibilityLabel="Percurso privado, norte para cima"
      >
        <Rect width="320" height="200" rx="18" fill="#151225" />
        {lines.map((line, i) => (
          <Polyline
            key={i}
            points={line.map((p) => p.join(',')).join(' ')}
            fill="none"
            stroke="#bc9bff"
            strokeWidth="4"
            strokeLinejoin="round"
            strokeLinecap="round"
          />
        ))}
        <Circle cx={start[0]} cy={start[1]} r={8} fill="#56e5c3" />
        <Circle cx={end[0]} cy={end[1]} r={5} fill="#ff9f59" stroke="white" strokeWidth={2} />
      </Svg>
      <Body>
        Percurso privado · Norte ↑ · Verde indica o início do trecho e laranja o último ponto.
      </Body>
      {points.length > 30 && (
        <Actions>
          <Choice
            label={focus ? 'Ver percurso inteiro' : 'Ampliar trecho final'}
            onPress={() => choose(!focus)}
          />
        </Actions>
      )}
    </>
  );
}

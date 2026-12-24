import { Figure } from './Figure';
import { regions, type Region } from './muscles';
import { useState } from 'react';
import { chooseBody, useSession } from '../features/session';
import { Body, Card } from '../ui/kit';
import { Choice, Actions } from '../strength/parts';
export function BodyPicker() {
  const [focus, select] = useState<Region>('Peitoral');
  const current = useSession().account?.body ?? 'neutral';
  return (
    <Card>
      <Body strong>Mapa muscular</Body>
      <Body>A representação muda apenas o desenho e fica neste aparelho.</Body>
      <Actions>
        {(
          [
            ['male', 'Masculina'],
            ['female', 'Feminina'],
            ['neutral', 'Escolher depois'],
          ] as const
        ).map(([key, label]) => (
          <Choice
            key={key}
            label={label}
            selected={current === key}
            onPress={() => chooseBody(key)}
          />
        ))}
      </Actions>
      {current !== 'neutral' && (
        <>
          <Figure
            key={current}
            shape={current}
            back={false}
            focus={focus}
            select={select}
            colors={
              Object.fromEntries(
                regions.map((r) => [r, focus === r ? '#965CE9' : '#867D99']),
              ) as Record<Region, string>
            }
          />
          <Body>{focus}</Body>
        </>
      )}
    </Card>
  );
}

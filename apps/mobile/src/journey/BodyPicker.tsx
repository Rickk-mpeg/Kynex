import { chooseBody, useSession } from '../features/session';
import { Body, Card } from '../ui/kit';
import { Choice, Actions } from '../strength/parts';
export function BodyPicker() {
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
    </Card>
  );
}

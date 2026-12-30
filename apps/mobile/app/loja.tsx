import { Alert } from 'react-native';
import { randomUUID } from 'expo-crypto';
import { useRouter } from 'expo-router';
import { useSession, trainingDatabase } from '../src/features/session';
import { wallet, economy } from '../src/journey/wallet';
import { useJourney } from '../src/journey/useJourney';
import { changed } from '../src/data/trainingChanges';
import { Screen, Title, Body, Card, Button } from '../src/ui/kit';
export default function Store() {
  const router = useRouter(),
    owner = useSession().account?.id,
    journey = useJourney(owner);
  if (!owner || !journey) return null;
  if (!journey.gamification) return (
    <Screen>
      <Button quiet label="Voltar" onPress={() => router.canGoBack() ? router.back() : router.replace('/')} />
      <Title>Loja de recompensas</Title>
      <Body>Gamificação oculta. Seu histórico continua disponível em Atividades e Agenda.</Body>
      <Button label="Preferências da ofensiva" onPress={() => router.push('/ofensiva')} />
    </Screen>
  );
  const store = wallet(trainingDatabase(), owner);
  const balance = store.balance();
  const history = store.history();
  return (
    <Screen>
      <Button quiet label="‹ Voltar" onPress={() => router.back()} />
      <Title>Loja de recompensas</Title>
      <Card>
        <Body strong>{balance} XP disponíveis</Body>
        <Body>
          {journey.xp.total} XP vitalícios · nível {journey.level.level}
        </Body>
        <Body>
          {economy.perDay === undefined
            ? 'Compras em breve.'
            : economy.perDay +
              ' XP por dia com treino válido, mesmo se fizer mais de um. Bônus e descansos não entram nesse saldo. Comprar não reduz seu nível.'}
        </Body>
      </Card>
      {economy.catalog.map((item) => {
        const n = store.inventory(item.id),
          limited = item.id === 'blocker',
          full = n >= (limited ? 3 : 1);
        const price = item.price;
        return (
          <Card key={item.id}>
            <Body strong>
              {item.name}
              {price ? ' · ' + price + ' XP' : ''}
            </Body>
            {limited && !journey.daily.todayRule && (
              <Button
                quiet
                label="Configurar dias protegidos para usar bloqueios"
                onPress={() => router.push('/ofensiva')}
              />
            )}
            <Body>
              {item.category} · {item.description}
            </Body>
            <Body>
              {limited ? n + '/3 no inventário' : n ? 'Adquirido' : 'Disponível para desbloquear'}
            </Body>
            {!!price && balance < price && !!economy.perDay && !full && (
              <Body>
                Faltam {price - balance} XP · {Math.ceil((price - balance) / economy.perDay)} dia(s)
                com treino válido. Respeite seus dias de descanso.
              </Body>
            )}
            <Button
              disabled={!price || balance < price || full}
              label={
                !price
                  ? 'Em breve'
                  : full
                    ? 'Já adquirido'
                    : balance < price
                      ? 'Saldo insuficiente · ' + price + ' XP'
                      : 'Comprar · ' + price + ' XP'
              }
              onPress={() => {
                const id = randomUUID();
                Alert.alert('Confirmar compra?', item.name + ' · ' + price + ' XP', [
                  { text: 'Cancelar' },
                  {
                    text: 'Comprar',
                    onPress: () => {
                      try {
                        store.buy(item.id, id);
                        changed(owner);
                      } catch {
                        Alert.alert('Compra indisponível. Confira o saldo e o inventário.');
                      }
                    },
                  },
                ]);
              }}
            />
          </Card>
        );
      })}
      <Title>Histórico da loja</Title>
      {!history.length && <Body>Nenhuma movimentação ainda.</Body>}
      {history.map((h) => (
        <Card key={h.id}>
          <Body>
            {h.localDay.split('-').reverse().join('/')} · {h.kind} ·{' '}
            {h.item ? economy.catalog.find((x) => x.id === h.item)?.name : 'Dia com treino'} ·{' '}
            {h.delta} XP
          </Body>
        </Card>
      ))}
    </Screen>
  );
}
export { RouteError as ErrorBoundary } from '../src/ui/RouteError';

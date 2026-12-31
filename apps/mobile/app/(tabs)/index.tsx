import { Reminder } from '../../src/journey/StreakSetup';
import { PermissionOnboarding } from '../../src/features/Permissions';
import { layout } from '../../src/ui/layout';
import { StreakCard } from '../../src/journey/StreakCard';
import { useState } from 'react';
import { Platform, Pressable, View, Text, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { Bell, CalendarDays, Dumbbell, UserRound } from 'lucide-react-native';
import { Body, Button, Card, Screen, Title, Wordmark, row, useColors } from '../../src/ui/kit';
import { useSession } from '../../src/features/session';
import { useJourney } from '../../src/journey/useJourney';
import { dayKey, weeklyDates, sessionDay, matchesEvent } from '../../src/journey/dates';
import { validActivity } from '../../src/journey/rewards';
import { BodyMap } from '../../src/journey/BodyMap';

export default function Home() {
  const { account } = useSession();
  const router = useRouter();
  const c = useColors();
  const { width, fontScale } = useWindowDimensions(),
    compact = layout(width, fontScale).stack;
  const [show, toggle] = useState(false);
  const data = useJourney(account?.id);
  const now = new Date(data?.now ?? 0);
  if (!account || !data) return null;
  const key = dayKey(now);
  const week = weeklyDates(now).map((d) => dayKey(d));
  const valid = data.strength.history.filter(validActivity);
  const label = (n: number) => (n === 1 ? '1 treino concluído' : n + ' treinos concluídos');
  const completed = valid.filter((w) => week.includes(sessionDay(w)));
  const today = data.events
    .filter(
      (e) => e.kind === 'workout' && e.date >= key && !completed.some((w) => matchesEvent(w, e)),
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <Screen tab>
      <View style={[row, { justifyContent: 'space-between' }]}>
        <Wordmark />
        <View style={row}>
        <Pressable accessibilityRole="button" accessibilityLabel="Notificações" onPress={() => router.push('/notificacoes')} style={{padding:13}}>
          <Bell color={c.accent} />
        </Pressable>
        <Pressable
          accessibilityLabel="Meu perfil"
          onPress={() => router.push('/perfil')}
          style={{ backgroundColor: c.soft, padding: 13, borderRadius: 24 }}
        >
          <UserRound color={c.accent} />
        </Pressable>
        </View>
      </View>
      {Platform.OS === 'web' &&
        (process.env.EXPO_PUBLIC_SUPABASE_URL || process.env.EXPO_PUBLIC_SOCIAL_URL) &&
        sessionStorage.getItem('kynex.invite') && (
          <Button label="Ver convite de amizade" onPress={() => router.navigate('/social')} />
        )}
      <View style={{ gap: 6 }}>
        <Text style={{ color: c.accent, fontWeight: '600' }}>
          {now.toLocaleDateString('pt-BR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </Text>
        <Title>
          {now.getHours() < 12 ? 'Bom dia' : now.getHours() < 18 ? 'Boa tarde' : 'Boa noite'},{' '}
          {account.profile?.display_name}!
        </Title>
      </View>
      <PermissionOnboarding key={account.id} owner={account.id} />
      {data.gamification && <Reminder owner={account.id} now={data.now} covered={data.daily.active || data.daily.protectedOn(data.daily.today)} />}
      {!data.strength.templates.some((t) => t.entries.length > 0) && (
        <Card>
          <Body strong>Monte seu primeiro treino com o Personal</Body>
          <Body>
            Escolha os dias, o tempo e os equipamentos. Revise a sugestão antes de salvar.
          </Body>
          <Button label="Começar com Personal" onPress={() => router.navigate('/personal')} />
        </Card>
      )}
      {data.gamification && (
        <View style={compact ? { gap: 12 } : row}>
          <StreakCard daily={data.daily} wide={compact} />
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Abrir progressão"
            style={compact ? undefined : { flex: 2 }}
            onPress={() => router.push('/progressao')}
          >
            <Card>
              <Body strong>
                Nível {data.level.level} · {data.level.title} ›
              </Body>
              <Body>
                {data.level.current}/{data.level.need} XP
              </Body>
              <View style={{ height: 8, borderRadius: 4, backgroundColor: c.soft }}>
                <View
                  style={{
                    height: 8,
                    borderRadius: 4,
                    backgroundColor: c.accent,
                    width: Math.min(1, data.level.current / data.level.need) * 100 + '%',
                  }}
                />
              </View>
            </Card>
          </Pressable>
        </View>
      )}
      {!data.gamification && <Button quiet label="Preferências da ofensiva" onPress={() => router.push('/ofensiva')} />}
      {!!data.error && <Body>{data.error}</Body>}
      <Card>
        <Body strong>
          {today
            ? today.date === key
              ? 'Treino de hoje'
              : 'Próximo · ' + today.date.split('-').reverse().join('/')
            : 'Hoje'}
        </Body>
        <Text style={{ color: c.ink, fontSize: 22, fontWeight: '800' }}>
          {today?.title ?? 'Sem treino planejado'}
        </Text>
        {today ? (
          <Button
            label="Abrir Atividades"
            onPress={() =>
              router.navigate(
                today.templateId
                  ? { pathname: '/atividades', params: { event: today.id } }
                  : '/atividades',
              )
            }
          />
        ) : (
          <Button
            quiet
            label="Planejar com Personal"
            onPress={() => router.navigate('/personal')}
          />
        )}
      </Card>
      {data.gamification && (
        <>
          <Button
            quiet
            label={show ? 'Fechar detalhes' : 'Como funciona a ofensiva e o XP?'}
            onPress={() => toggle(!show)}
          />
          {show && (
            <Card>
              <Body>
                Atividade válida ou descanso registrado vale 40 XP por dia. O primeiro nível pede 100 XP
                e o custo sobe 50 XP por nível.
              </Body>
              <Body>
                Uma atividade registrada com ao menos um exercício válido conta na ofensiva, mesmo que a ficha não esteja completa. A sequência inclui os dias protegidos após a configuração. Uma falta sem proteção quebra
                a sequência depois da meia-noite. Após configurar os dias protegidos, marcar descanso
                não altera a escala.
              </Body>
              {data.xp.entries.slice(0, 10).map((e) => (
                <Body key={e.id}>
                  {(e.day ?? dayKey(e.at)).split('-').reverse().join('/')} · {e.reason} +{e.amount} XP
                </Body>
              ))}
            </Card>
          )}
          <Button quiet label="Ver progressão e extrato" onPress={() => router.push('/progressao')} />
        </>
      )}
      <BodyMap history={data.strength.history} now={data.now} />
      <Pressable onPress={() => router.push('/agenda')}>
        <Card>
          <CalendarDays color={c.accent} />
          <Body strong>Esta semana</Body>
          <Body>
            {label(data.activities.filter((a) => a.valid && week.includes(a.day)).length)} ·{' '}
            {data.events.filter((e) => week.includes(e.date) && e.kind === 'workout').length}{' '}
            planejados
          </Body>
        </Card>
      </Pressable>
      <Pressable onPress={() => router.push('/atividades')}>
        <Card>
          <Dumbbell color={c.accent} />
          <Body strong>Evolução</Body>
          <Body>
            {label(data.activities.filter((a) => a.valid).length)}{data.gamification ? ' · ' + data.xp.total + ' XP' : ''}
          </Body>
        </Card>
      </Pressable>
    </Screen>
  );
}

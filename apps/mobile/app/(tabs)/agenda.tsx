import { Challenge } from '../../src/social/Challenge';
import { streakStore } from '../../src/journey/streak';
import { layout } from '../../src/ui/layout';
import { StreakCard } from '../../src/journey/StreakCard';
import { useJourney } from '../../src/journey/useJourney';

import { shiftDay, groupByDay } from '../../src/journey/dates';
import { changed } from '../../src/data/trainingChanges';
import { WorkoutPhoto } from '../../src/photos/WorkoutPhoto';
import { formatSets } from '../../src/strength/formatSets';
import { validActivity } from '../../src/journey/rewards';
import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, Text, View, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Screen, Title, row, useColors } from '../../src/ui/kit';
import { trainingDatabase, useSession } from '../../src/features/session';

import { journeyRepository, sessionDay, dayKey, weeklyDates } from '../../src/journey/model';

export default function Agenda() {
  const { account } = useSession();
  return account ? <Calendar key={account.id} owner={account.id} /> : null;
}
function Calendar({ owner }: { owner: string }) {
  const { width, fontScale } = useWindowDimensions(),
    sizes = layout(width, fontScale);
  const router = useRouter();
  const db = trainingDatabase();
  const journey = useJourney(owner);
  const daily = journey?.daily;
  const gamification = journey?.gamification !== false;
  const repo = useMemo(() => journeyRepository(db, owner), [owner, db]);
  const refresh = () => changed(owner);
  // The flame and calendar must render the very same owner and day snapshot.
  const data = useMemo(
    () => ({
      runs: groupByDay(
        journey?.activities.flatMap((a) => ('track' in a ? [a.track] : [])) ?? [],
        (a) => a.day,
      ),
      byDay: groupByDay(journey?.strength.history ?? [], sessionDay),
      events: groupByDay(journey?.events ?? [], (e) => e.date),
      templates: journey?.strength.templates ?? [],
    }),
    [journey],
  );
  // Follow the local day until the user explicitly browses a different date.
  const [browsing, browse] = useState<string>();
  const today = daily?.today ?? dayKey(new Date());
  const cursor = new Date((browsing ?? today) + 'T12:00:00');
  function setCursor(date: Date) {
    const key = dayKey(date);
    browse(key === today ? undefined : key);
  }
  const [week, setWeek] = useState(false);
  const c = useColors(),
    year = cursor.getFullYear(),
    month = cursor.getMonth(),
    selected = dayKey(cursor);
  const selectedEvents = data.events.get(selected) ?? [];
  const cells: (Date | null)[] = week
    ? weeklyDates(cursor)
    : [
        ...Array((new Date(year, month, 1).getDay() + 6) % 7).fill(null),
        ...Array.from(
          { length: new Date(year, month + 1, 0).getDate() },
          (_, i) => new Date(year, month, i + 1, 12),
        ),
      ];
  const shift = (n: number) =>
    setCursor(
      week ? new Date(year, month, cursor.getDate() + 7 * n) : new Date(year, month + n, 1),
    );
  const add = (kind: 'rest' | 'protected') => {
    try {
      db.withTransactionSync(() =>
        repo.saveEvent({
          id: randomUUID(),
          date: selected,
          kind,
          title: kind === 'rest' ? 'Descanso' : 'Escudo · feriado ou pausa',
        }),
      );
      refresh();
    } catch {
      Alert.alert('Não foi possível salvar o evento.');
    }
  };
  return (
    <Screen tab>
      {gamification && daily && <StreakCard daily={daily} wide />}
      {!!journey?.error && <Body>{journey.error}</Body>}
      <Title>Agenda</Title>
      <View style={[row, { justifyContent: 'space-between', flexWrap: 'wrap' }]}>
        <Button quiet label="‹" onPress={() => shift(-1)} />
        <Body strong>
          {cursor.toLocaleDateString('pt-BR', {
            month: 'long',
            year: 'numeric',
          })}
        </Body>
        <Button quiet label="›" onPress={() => shift(1)} />
      </View>
      <View style={[row, { flexWrap: 'wrap' }]}>
        <Button quiet label={week ? 'Ver mês' : 'Ver semana'} onPress={() => setWeek(!week)} />
        <Button quiet label="Hoje" onPress={() => setCursor(new Date())} />
      </View>
      <ScrollView horizontal contentContainerStyle={{ flexGrow: 1 }}>
        <View style={{ width: sizes.calendar, flexDirection: 'row', flexWrap: 'wrap' }}>
          {['S', 'T', 'Q', 'Q', 'S', 'S', 'D'].map((x, i) => (
            <Text
              key={i}
              style={{ width: sizes.calendar / 7, textAlign: 'center', color: c.muted }}
            >
              {x}
            </Text>
          ))}
          {cells.map((d, i) => {
            if (!d) return <View key={i} style={{ width: sizes.calendar / 7 }} />;
            const key = dayKey(d),
              workouts = data.byDay.get(key) ?? [],
              events = data.events.get(key) ?? [];
            const state = gamification ? daily?.states.get(key)?.state : undefined;
            const icon =
              workouts.some(validActivity) || data.runs.get(key)?.some((r) => r.valid)
                ? gamification ? '🔥' : '✓'
                : state === 'freeze'
                  ? '❄️'
                  : state === 'blocker'
                    ? '🔒'
                    : state === 'lost'
                      ? '○'
                      : state === 'protected' || (gamification && daily?.protectedOn(key))
                        ? '🛡'
                        : events.some((e) => e.kind === 'protected')
                          ? '🛡'
                          : events.some((e) => e.kind === 'rest')
                            ? '☾'
                            : workouts.length || data.runs.get(key)?.length
                              ? '◐'
                              : events.length
                                ? '•'
                                : '';
            let uri: string | undefined;
            for (const item of workouts) {
              uri = repo.photo(item.id);
              if (uri) break;
            }
            return (
              <Pressable
                key={key}
                accessibilityLabel={d.toLocaleDateString('pt-BR') + ' ' + icon}
                onPress={() => setCursor(d)}
                style={{
                  width: sizes.calendar / 7,
                  height: Math.max(68, sizes.cell + 8),
                  borderRadius: 12,
                  alignItems: 'center',
                  justifyContent: 'center',
                  backgroundColor: key === selected ? c.soft : 'transparent',
                  borderWidth: key === selected ? 2 : 0,
                  borderColor: c.accent,
                }}
              >
                <Text style={{ color: c.ink, fontWeight: '700' }}>{d.getDate()}</Text>
                {uri ? (
                  <>
                    <Text style={{ fontSize: 11, color: c.accent }}>{icon}</Text>
                    <Image source={{ uri }} style={{ width: 19, height: 19, borderRadius: 6 }} />
                  </>
                ) : (
                  <Text style={{ color: c.accent }}>{icon}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <Body>
        • Planejado 🔥 Concluído ◐ Parcial ☾ Descanso 🛡 Protegido ❄️ Congelado 🔒 Bloqueio ○
        Sequência perdida
      </Body>
      <Card>
        <Body strong>
          {cursor.toLocaleDateString('pt-BR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </Body>
        {selectedEvents.map((e) => (
          <View key={e.id}>
            {e.id.startsWith('freeze:') || (daily?.states.has(e.date) && e.kind !== 'workout') ? (
              <Body>{e.title}</Body>
            ) : (
              <Button
                quiet
                key={e.id}
                label={e.title + ' · Remover'}
                onPress={() =>
                  Alert.alert(
                    'Remover este evento?',
                    repo.photo(e.id)
                      ? e.title + ' · A foto deste evento também será removida.'
                      : e.title,
                    [
                      { text: 'Cancelar' },
                      {
                        text: 'Remover',
                        style: 'destructive',
                        onPress: () => {
                          try {
                            repo.deleteEvent(e.id);
                          } catch {
                            Alert.alert('Não foi possível remover o evento.');
                          }
                          refresh();
                        },
                      },
                    ],
                  )
                }
              />
            )}
            {e.templateId && e.date >= today && (
              <View style={[row, { flexWrap: 'wrap' }]}>
                {[-1, 1].map((delta) => {
                  const dest = shiftDay(e.date, delta);
                  return dest < today ? null : (
                    <Button
                      quiet
                      key={delta}
                      label={delta === 1 ? 'Adiar um dia' : 'Antecipar um dia'}
                      onPress={() =>
                        Alert.alert(
                          'Mover apenas este treino?',
                          e.title + ' · ' + dest.split('-').reverse().join('/'),
                          [
                            { text: 'Cancelar' },
                            {
                              text: 'Mover',
                              onPress: () => {
                                try {
                                  repo.move(e.id, dest);
                                  browse(dest);
                                  refresh();
                                } catch (err) {
                                  Alert.alert(
                                    'Não foi possível mover',
                                    err instanceof Error ? err.message : 'Revise a data.',
                                  );
                                }
                              },
                            },
                          ],
                        )
                      }
                    />
                  );
                })}
              </View>
            )}
            {e.templateId && (
              <Button
                label="Visualizar treino"
                quiet
                onPress={() =>
                  router.navigate({ pathname: '/atividades', params: { event: e.id } })
                }
              />
            )}
            {repo.photo(e.id) && (
              <Image
                accessibilityLabel="Foto antiga do evento"
                source={{ uri: repo.photo(e.id) }}
                style={{ height: 160 }}
                resizeMode="contain"
              />
            )}
          </View>
        ))}
        {data.runs.get(selected)?.map((r) => (
          <View key={r.id}>
            <Body strong>
              {r.valid ? '✓' : 'Parcial ·'} {r.sport} · {(r.meters / 1000).toFixed(2)} km ·{' '}
              {Math.floor(r.elapsed / 60000)} min
            </Body>
            {!!r.notes && <Body>{r.notes}</Body>}
          </View>
        ))}
        {(data.byDay.get(selected) ?? []).map((w) => {
          return (
            <View key={w.id} style={{ gap: 8 }}>
              <Body strong>
                {validActivity(w) ? '✓' : 'Registro parcial ·'} {w.name}
              </Body>
              {w.entries.map((e, i) => (
                <Body key={i}>
                  {e.exercise.name} · {formatSets(e)}
                </Body>
              ))}
              <WorkoutPhoto target={w.id} refresh={refresh} />
            </View>
          );
        })}
      </Card>
      {gamification && <Challenge day={selected} />}
      <Card>
        <Body strong>Organizar a semana</Body>
        {gamification && daily &&
          !daily.todayRule &&
          selected < daily.today &&
          !daily.done.has(selected) &&
          !daily.protectedOn(selected) && (
            <Button
              label={'Usar bloqueio de ofensiva · ' + daily.freezes}
              disabled={!daily.freezes}
              onPress={() =>
                Alert.alert('Proteger esta data?', 'Será usado um bloqueio anterior.', [
                  { text: 'Cancelar' },
                  {
                    text: 'Proteger',
                    onPress: () => {
                      try {
                        if (!streakStore(db, owner).protect(selected))
                          Alert.alert('Bloqueio indisponível.');
                        refresh();
                      } catch {
                        Alert.alert('Não foi possível proteger a data.');
                      }
                    },
                  },
                ])
              }
            />
          )}
        {selected >= today &&
          data.templates
            .filter((t) => !t.planId && !t.archived && t.entries.length)
            .map((t) => (
              <Button
                quiet
                key={t.id}
                label={'+ Agendar · ' + t.name}
                onPress={() => {
                  try {
                    repo.saveEvent({
                      id: randomUUID(),
                      date: selected,
                      title: t.name,
                      kind: 'workout',
                      templateId: t.id,
                      templateRevision: t.revision,
                    });
                    refresh();
                  } catch {
                    Alert.alert('Não foi possível agendar.');
                  }
                }}
              />
            ))}
        {data.templates.some((t) => t.entries.length) ? (
          <Button label="Ajustar agenda no Personal" onPress={() => router.navigate('/personal')} />
        ) : (
          <>
            <Button quiet label="Planejar treino" onPress={() => router.navigate('/personal')} />
            <Body>Você ainda não tem treinos. Faça um treino em Personal</Body>
          </>
        )}
        <Button
          disabled={!!daily?.todayRule && selected < daily.today}
          quiet
          label="+ Descanso"
          onPress={() => add('rest')}
        />
        {!daily?.todayRule ? (
          <Button quiet label="+ Escudo para feriado ou pausa" onPress={() => add('protected')} />
        ) : (
          <Body>O registro de descanso não muda seus dias protegidos.</Body>
        )}
      </Card>
    </Screen>
  );
}

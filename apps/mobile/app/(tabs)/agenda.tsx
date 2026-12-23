import { layout } from '../../src/ui/layout';
import { StreakCard } from '../../src/journey/StreakCard';
import { useJourney } from '../../src/journey/useJourney';
import { streakStore } from '../../src/journey/streak';
import { weekend } from '../../src/journey/dates';
import { changed } from '../../src/data/trainingChanges';
import { WorkoutPhoto } from '../../src/photos/WorkoutPhoto';
import { photos } from '../../src/photos/repository';
import { formatSets } from '../../src/strength/formatSets';
import { validActivity } from '../../src/journey/rewards';
import { useMemo, useState } from 'react';
import { Alert, Image, Pressable, Text, View, ScrollView, useWindowDimensions } from 'react-native';
import { useRouter } from 'expo-router';
import { randomUUID } from 'expo-crypto';
import { Body, Button, Card, Field, Screen, Title, row, useColors } from '../../src/ui/kit';
import { trainingDatabase, useSession } from '../../src/features/session';
import { type Template } from '../../src/strength/model';
import {
  journeyRepository,
  sessionDay,
  dayKey,
  weeklyDates,
  type JourneyEvent,
} from '../../src/journey/model';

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
  const repo = useMemo(() => journeyRepository(db, owner), [owner, db]);
  const refresh = () => changed(owner);
  // The flame and calendar must render the very same owner and day snapshot.
  const history = journey?.strength.history ?? [];
  const byDay = new Map<string, typeof history>();
  for (const w of history) {
    const k = sessionDay(w);
    const list = byDay.get(k) ?? [];
    list.push(w);
    byDay.set(k, list);
  }
  const data = {
    byDay,
    events: journey?.events ?? [],
    templates: journey?.strength.templates ?? [],
  };
  // Follow the local day until the user explicitly browses a different date.
  const [browsing, browse] = useState<string>();
  const today = daily?.today ?? dayKey(new Date());
  const cursor = new Date((browsing ?? today) + 'T12:00:00');
  function setCursor(date: Date) {
    const key = dayKey(date);
    browse(key === today ? undefined : key);
  }
  const [week, setWeek] = useState(false);
  const [title, setTitle] = useState('Treino'),
    [plan, setPlan] = useState<Template>(),
    [repeat, setRepeat] = useState(false);
  const c = useColors(),
    year = cursor.getFullYear(),
    month = cursor.getMonth(),
    selected = dayKey(cursor);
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
  const add = (kind: JourneyEvent['kind']) => {
    const name =
      kind === 'rest'
        ? 'Descanso'
        : kind === 'protected'
          ? 'Escudo · feriado ou pausa'
          : title.trim() || 'Treino';
    try {
      db.withTransactionSync(() => {
        for (let i = 0; i < (repeat && kind === 'workout' ? 4 : 1); i++) {
          const date = dayKey(new Date(year, month, cursor.getDate() + 7 * i, 12));

          repo.saveEvent({
            id: randomUUID(),
            date,
            kind,
            title: name,
            templateId: kind === 'workout' ? plan?.id : undefined,
            templateRevision: kind === 'workout' ? plan?.revision : undefined,
            recurring: kind === 'workout' && repeat,
          });
        }
      });
      refresh();
    } catch {
      Alert.alert('Não foi possível salvar o evento.');
    }
  };
  return (
    <Screen tab>
      {daily && <StreakCard daily={daily} wide />}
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
              events = data.events.filter((e) => e.date === key);
            const icon = workouts.some(validActivity)
              ? '✓'
              : events.some((e) => e.kind === 'protected')
                ? '🛡'
                : events.some((e) => e.kind === 'rest')
                  ? '☾'
                  : workouts.length
                    ? '◐'
                    : events.length
                      ? '•'
                      : '';
            const uri = [...workouts, ...events]
              .map((w) => photos(db, owner).uri(w.id))
              .find(Boolean);
            return (
              <Pressable
                key={key}
                accessibilityLabel={d.toLocaleDateString('pt-BR') + ' ' + icon}
                onPress={() => setCursor(d)}
                style={{
                  width: sizes.calendar / 7,
                  height: Math.max(54, sizes.cell + 8),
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
                  <Image source={{ uri }} style={{ width: 24, height: 24, borderRadius: 6 }} />
                ) : (
                  <Text style={{ color: c.accent }}>{icon}</Text>
                )}
              </Pressable>
            );
          })}
        </View>
      </ScrollView>
      <Body>• Planejado ✓ Concluído ◐ Parcial ☾ Descanso 🛡 Protegido</Body>
      <Card>
        <Body strong>
          {cursor.toLocaleDateString('pt-BR', {
            weekday: 'long',
            day: 'numeric',
            month: 'long',
          })}
        </Body>
        {data.events
          .filter((e) => e.date === selected)
          .map((e) => (
            <View key={e.id}>
              {e.id.startsWith('freeze:') ? (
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
              {e.templateId && (
                <Button
                  label="Visualizar treino"
                  quiet
                  onPress={() =>
                    router.navigate({ pathname: '/atividades', params: { event: e.id } })
                  }
                />
              )}
              {e.kind === 'workout' && <WorkoutPhoto target={e.id} refresh={refresh} />}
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
      <Card>
        <Body strong>Planejar</Body>
        {daily &&
          selected < daily.today &&
          !weekend(selected) &&
          !data.byDay.get(selected)?.some(validActivity) &&
          !data.events.some((e) => e.date === selected && e.kind !== 'workout') && (
            <Button
              quiet
              label={'Usar bloqueio de ofensiva · ' + daily.freezes}
              disabled={!daily.freezes}
              onPress={() =>
                Alert.alert('Proteger esta data?', 'Será usado um bloqueio de ofensiva.', [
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
        {data.templates
          .filter((t) => !t.archived)
          .map((t) => (
            <Button
              quiet
              key={t.id}
              label={(plan?.id === t.id ? '✓ ' : '') + t.name}
              onPress={() => {
                setPlan(t);
                setTitle(t.name);
              }}
            />
          ))}
        <Field
          label="Nome do treino"
          value={title}
          onChangeText={(v) => {
            setTitle(v);
            setPlan(undefined);
          }}
        />
        <Button
          quiet
          label={repeat ? '✓ Repetir por 4 semanas' : 'Repetir por 4 semanas'}
          onPress={() => setRepeat(!repeat)}
        />
        <Button label="Planejar treino" onPress={() => add('workout')} />
        <Button quiet label="+ Descanso" onPress={() => add('rest')} />
        <Button quiet label="+ Escudo para feriado ou pausa" onPress={() => add('protected')} />
      </Card>
    </Screen>
  );
}

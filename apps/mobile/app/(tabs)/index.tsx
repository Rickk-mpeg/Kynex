import { useCallback, useReducer, useState } from "react";
import { Pressable, View, Text } from "react-native";
import { useFocusEffect, useRouter } from "expo-router";
import { CalendarDays, Dumbbell, Flame, UserRound } from "lucide-react-native";
import {
  Body,
  Button,
  Card,
  Screen,
  Title,
  Wordmark,
  row,
  useColors,
} from "../../src/ui/kit";
import { trainingDatabase, useSession } from "../../src/features/session";
import { repository } from "../../src/strength/model";
import {
  journeyRepository,
  derivedXp,
  levelFor,
  streak,
  dayKey,
  weeklyDates,
} from "../../src/journey/model";
import { BodyMap } from "../../src/journey/BodyMap";

export default function Home() {
  const { account } = useSession();
  const router = useRouter();
  const c = useColors();
  const now = new Date();
  const [, refresh] = useReducer((v: number) => v + 1, 0);
  const [show, toggle] = useState(false);
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, []),
  );
  const data = (() => {
    if (!account) return null;
    const db = trainingDatabase();
    const strength = repository(db, account.id).read();
    const journey = journeyRepository(db, account.id);
    const events = journey.events();
    const xp = derivedXp(strength.history, journey.xp());
    return {
      strength,
      events,
      xp,
      level: levelFor(xp.total),
      streak: streak(strength.history, events),
    };
  })();
  if (!account || !data) return null;
  const key = dayKey(now);
  const week = weeklyDates(now).map((d) => dayKey(d));
  const completed = data.strength.history.filter((w) =>
    week.includes(dayKey(w.ended ?? w.started)),
  );
  const today = data.events
    .filter(
      (e) =>
        e.kind === "workout" &&
        e.date >= key &&
        !completed.some(
          (w) =>
            dayKey(w.ended ?? w.started) === e.date &&
            (!e.templateId || w.templateId === e.templateId),
        ),
    )
    .sort((a, b) => a.date.localeCompare(b.date))[0];
  return (
    <Screen tab>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Wordmark />
        <Pressable
          accessibilityLabel="Meu perfil"
          onPress={() => router.push("/perfil")}
          style={{ backgroundColor: c.soft, padding: 13, borderRadius: 24 }}
        >
          <UserRound color={c.accent} />
        </Pressable>
      </View>
      <View style={{ gap: 6 }}>
        <Text style={{ color: c.accent, fontWeight: "600" }}>
          {now.toLocaleDateString("pt-BR", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </Text>
        <Title>
          {now.getHours() < 12
            ? "Bom dia"
            : now.getHours() < 18
              ? "Boa tarde"
              : "Boa noite"}
          , {account.profile?.display_name}!
        </Title>
      </View>
      <View style={row}>
        <Card style={{ flex: 1 }}>
          <Flame color="#F97316" />
          <Body strong>{data.streak} dias</Body>
          <Body>Ofensiva</Body>
        </Card>
        <Card style={{ flex: 2 }}>
          <Body strong>
            Nível {data.level.level} · {data.level.title}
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
                width:
                  Math.min(1, data.level.current / data.level.need) * 100 + "%",
              }}
            />
          </View>
        </Card>
      </View>
      <Card>
        <Body strong>
          {today
            ? today.date === key
              ? "Treino de hoje"
              : "Próximo · " + today.date.split("-").reverse().join("/")
            : "Hoje"}
        </Body>
        <Text style={{ color: c.ink, fontSize: 22, fontWeight: "800" }}>
          {today?.title ?? "Sem treino planejado"}
        </Text>
        {today ? (
          <Button
            label="Abrir Atividades"
            onPress={() => router.push("/atividades")}
          />
        ) : (
          <Button
            quiet
            label="Planejar na Agenda"
            onPress={() => router.push("/agenda")}
          />
        )}
      </Card>
      <Button
        quiet
        label={show ? "Fechar detalhes" : "Como funciona a ofensiva e o XP?"}
        onPress={() => toggle(!show)}
      />
      {show && (
        <Card>
          <Body>
            O primeiro treino concluído no dia vale 40 XP. O primeiro nível pede
            100 XP e o custo sobe 50 XP por nível.
          </Body>
          <Body>
            A ofensiva conta dias treinados. Só uma falta planejada em dia útil
            quebra a sequência depois da meia-noite. Descanso, escudos e fins de
            semana preservam o fogo.
          </Body>
          {data.xp.entries.slice(0, 10).map((e) => (
            <Body key={e.id}>
              {new Date(e.at).toLocaleDateString("pt-BR")} · {e.reason} +
              {e.amount} XP
            </Body>
          ))}
        </Card>
      )}
      <BodyMap history={data.strength.history} />
      <Pressable onPress={() => router.push("/agenda")}>
        <Card>
          <CalendarDays color={c.accent} />
          <Body strong>Esta semana</Body>
          <Body>
            {completed.length} treinos concluídos ·{" "}
            {
              data.events.filter(
                (e) => week.includes(e.date) && e.kind === "workout",
              ).length
            }{" "}
            planejados
          </Body>
        </Card>
      </Pressable>
      <Pressable onPress={() => router.push("/atividades")}>
        <Card>
          <Dumbbell color={c.accent} />
          <Body strong>Evolução</Body>
          <Body>
            {data.strength.history.length} treinos concluídos · {data.xp.total}{" "}
            XP
          </Body>
        </Card>
      </Pressable>
    </Screen>
  );
}

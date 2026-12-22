import { useCallback, useMemo, useReducer, useState } from "react";
import { Alert, Image, Pressable, Text, View } from "react-native";
import { useFocusEffect } from "expo-router";
import { randomUUID } from "expo-crypto";
import {
  Body,
  Button,
  Card,
  Field,
  Screen,
  Title,
  row,
  useColors,
} from "../../src/ui/kit";
import { trainingDatabase, useSession } from "../../src/features/session";
import { repository, type Template } from "../../src/strength/model";
import {
  journeyRepository,
  dayKey,
  weeklyDates,
  type JourneyEvent,
} from "../../src/journey/model";

export default function Agenda() {
  const { account } = useSession();
  return account ? <Calendar key={account.id} owner={account.id} /> : null;
}
function Calendar({ owner }: { owner: string }) {
  const db = trainingDatabase();
  const repo = useMemo(() => journeyRepository(db, owner), [owner, db]);
  const [revision, refresh] = useReducer((x: number) => x + 1, 0);
  useFocusEffect(
    useCallback(() => {
      refresh();
    }, []),
  );
  const data = useMemo(() => {
    const { history, templates } = repository(db, owner).read();
    const events = repo.events();
    const byDay = new Map<string, typeof history>();
    for (const w of history) {
      const k = dayKey(w.ended ?? w.started);
      const list = byDay.get(k) ?? [];
      list.push(w);
      byDay.set(k, list);
    }
    return { byDay, templates, events, revision };
  }, [db, owner, repo, revision]);
  const [cursor, setCursor] = useState(new Date()),
    [week, setWeek] = useState(false);
  const [title, setTitle] = useState("Treino"),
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
      week
        ? new Date(year, month, cursor.getDate() + 7 * n)
        : new Date(year, month + n, 1),
    );
  const add = (kind: JourneyEvent["kind"]) => {
    const name =
      kind === "rest"
        ? "Descanso"
        : kind === "protected"
          ? "Escudo · feriado ou pausa"
          : title.trim() || "Treino";
    db.withTransactionSync(() => {
      for (let i = 0; i < (repeat && kind === "workout" ? 4 : 1); i++) {
        const date = dayKey(
          new Date(year, month, cursor.getDate() + 7 * i, 12),
        );
        if (
          !data.events.some(
            (e) => e.date === date && e.kind === kind && e.title === name,
          )
        )
          repo.saveEvent({
            id: randomUUID(),
            date,
            kind,
            title: name,
            templateId: kind === "workout" ? plan?.id : undefined,
            recurring: kind === "workout" && repeat,
          });
      }
    });
    refresh();
  };
  async function photo(id: string) {
    try {
      const picker = await import("expo-image-picker");
      const result = await picker.launchImageLibraryAsync({
        mediaTypes: ["images"],
        allowsEditing: true,
        aspect: [1, 1],
        quality: 0.35,
        base64: true,
        exif: false,
      });
      if (result.canceled) return;
      const encoded = result.assets[0]?.base64;
      if (!encoded || encoded.length > 1500000)
        return Alert.alert("Escolha uma imagem menor ou recorte a foto.");
      repo.setPhoto(id, "data:image/jpeg;base64," + encoded);
      refresh();
    } catch {
      Alert.alert("Não foi possível salvar a foto. Tente outra imagem.");
    }
  }
  return (
    <Screen tab>
      <Title>Agenda</Title>
      <View style={[row, { justifyContent: "space-between" }]}>
        <Button quiet label="‹" onPress={() => shift(-1)} />
        <Body strong>
          {cursor.toLocaleDateString("pt-BR", {
            month: "long",
            year: "numeric",
          })}
        </Body>
        <Button quiet label="›" onPress={() => shift(1)} />
      </View>
      <View style={row}>
        <Button
          quiet
          label={week ? "Ver mês" : "Ver semana"}
          onPress={() => setWeek(!week)}
        />
        <Button quiet label="Hoje" onPress={() => setCursor(new Date())} />
      </View>
      <View style={{ flexDirection: "row", flexWrap: "wrap" }}>
        {["S", "T", "Q", "Q", "S", "S", "D"].map((x, i) => (
          <Text
            key={i}
            style={{ width: "14.28%", textAlign: "center", color: c.muted }}
          >
            {x}
          </Text>
        ))}
        {cells.map((d, i) => {
          if (!d) return <View key={i} style={{ width: "14.28%" }} />;
          const key = dayKey(d),
            workouts = data.byDay.get(key) ?? [],
            events = data.events.filter((e) => e.date === key);
          const icon = workouts.length
            ? "✓"
            : events.some((e) => e.kind === "protected")
              ? "🛡"
              : events.some((e) => e.kind === "rest")
                ? "☾"
                : events.length
                  ? "•"
                  : "";
          const uri = workouts.map((w) => repo.photo(w.id)).find(Boolean);
          return (
            <Pressable
              key={key}
              accessibilityLabel={d.toLocaleDateString("pt-BR") + " " + icon}
              onPress={() => setCursor(d)}
              style={{
                width: "14.28%",
                height: 54,
                borderRadius: 12,
                alignItems: "center",
                justifyContent: "center",
                backgroundColor: key === selected ? c.soft : "transparent",
                borderWidth: key === selected ? 2 : 0,
                borderColor: c.accent,
              }}
            >
              <Text style={{ color: c.ink, fontWeight: "700" }}>
                {d.getDate()}
              </Text>
              {uri ? (
                <Image
                  source={{ uri }}
                  style={{ width: 24, height: 24, borderRadius: 6 }}
                />
              ) : (
                <Text style={{ color: c.accent }}>{icon}</Text>
              )}
            </Pressable>
          );
        })}
      </View>
      <Body>• Planejado ✓ Concluído ☾ Descanso 🛡 Protegido</Body>
      <Card>
        <Body strong>
          {cursor.toLocaleDateString("pt-BR", {
            weekday: "long",
            day: "numeric",
            month: "long",
          })}
        </Body>
        {data.events
          .filter((e) => e.date === selected)
          .map((e) => (
            <Button
              quiet
              key={e.id}
              label={e.title + " · Remover"}
              onPress={() =>
                Alert.alert("Remover este evento?", e.title, [
                  { text: "Cancelar" },
                  {
                    text: "Remover",
                    style: "destructive",
                    onPress: () => {
                      repo.deleteEvent(e.id);
                      refresh();
                    },
                  },
                ])
              }
            />
          ))}
        {(data.byDay.get(selected) ?? []).map((w) => {
          const uri = repo.photo(w.id);
          return (
            <View key={w.id} style={{ gap: 8 }}>
              <Body strong>✓ {w.name}</Body>
              {w.entries.map((e, i) => (
                <Body key={i}>
                  {e.exercise.name} ·{" "}
                  {e.logs
                    .filter((l) => l.done)
                    .map(
                      (l) =>
                        l.reps +
                        " rep" +
                        (l.load ? " × " + l.load + " kg" : ""),
                    )
                    .join(", ") || "Sem séries"}
                </Body>
              ))}
              {uri && (
                <Image
                  style={{ width: "100%", aspectRatio: 1, borderRadius: 16 }}
                  source={{ uri }}
                />
              )}
              <Button
                quiet
                label={uri ? "Trocar foto" : "Adicionar foto local"}
                onPress={() => photo(w.id)}
              />
              {uri && (
                <Button
                  quiet
                  label="Remover foto"
                  onPress={() =>
                    Alert.alert("Remover foto do treino?", undefined, [
                      { text: "Cancelar" },
                      {
                        text: "Remover",
                        onPress: () => {
                          repo.setPhoto(w.id, null);
                          refresh();
                        },
                      },
                    ])
                  }
                />
              )}
            </View>
          );
        })}
      </Card>
      <Card>
        <Body strong>Planejar</Body>
        {data.templates
          .filter((t) => !t.archived)
          .map((t) => (
            <Button
              quiet
              key={t.id}
              label={(plan?.id === t.id ? "✓ " : "") + t.name}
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
          label={repeat ? "✓ Repetir por 4 semanas" : "Repetir por 4 semanas"}
          onPress={() => setRepeat(!repeat)}
        />
        <Button label="Planejar treino" onPress={() => add("workout")} />
        <Button quiet label="+ Descanso" onPress={() => add("rest")} />
        <Button
          quiet
          label="+ Escudo para feriado ou pausa"
          onPress={() => add("protected")}
        />
      </Card>
    </Screen>
  );
}

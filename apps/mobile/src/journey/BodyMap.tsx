import { useState } from "react";
import { Pressable, View, Text } from "react-native";
import Svg, { Circle, Ellipse, Line } from "react-native-svg";
import type { Workout } from "../strength/model";
import { Card, Body, useColors, row } from "../ui/kit";

function status(history: Workout[], muscle: string) {
  const hit = history.find((w) =>
    w.entries.some(
      (e) =>
        e.logs.some((l) => l.done) &&
        new RegExp(muscle, "i").test(e.exercise.muscle),
    ),
  );
  if (!hit) return "Sem registro";
  const hours = (Date.now() - (hit.ended ?? hit.started)) / 3600000;
  return hours < 24 ? "Até 24 h" : hours < 48 ? "24–48 h" : "Há mais de 48 h";
}
export function BodyMap({ history }: { history: Workout[] }) {
  const c = useColors();
  const [focus, select] = useState("Peitoral");
  const groups: Record<string, string> = {
    Peitoral: "peit",
    Costas: "cost",
    Pernas: "pern|quadrí|posterior|glúte|panturr",
    Braços: "bíceps|tríceps",
    Ombros: "ombr",
    Abdômen: "abd",
  };
  const names = history.flatMap((w) =>
    w.entries
      .filter(
        (e) =>
          e.logs.some((l) => l.done) &&
          new RegExp(groups[focus] ?? "$", "i").test(e.exercise.muscle),
      )
      .map((e) => e.exercise.name),
  );
  const chest = status(history, "peit"),
    back = status(history, "cost"),
    legs = status(history, "pern|quadrí|posterior|glúte|panturr");
  const tone = (s: string) =>
    s === "Até 24 h" ? c.accent : s === "24–48 h" ? c.muted : c.line;
  const body = (x: number, backView = false) => (
    <>
      <Circle cx={x} cy="28" r="14" fill={c.soft} stroke={c.muted} />
      <Line
        x1={x}
        y1="42"
        x2={x}
        y2="126"
        stroke={c.muted}
        strokeWidth="18"
        strokeLinecap="round"
      />
      <Line
        x1={x - 7}
        y1="60"
        x2={x - 34}
        y2="112"
        stroke={c.muted}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <Line
        x1={x + 7}
        y1="60"
        x2={x + 34}
        y2="112"
        stroke={c.muted}
        strokeWidth="10"
        strokeLinecap="round"
      />
      <Line
        x1={x - 5}
        y1="124"
        x2={x - 18}
        y2="190"
        stroke={c.muted}
        strokeWidth="11"
        strokeLinecap="round"
      />
      <Line
        x1={x + 5}
        y1="124"
        x2={x + 18}
        y2="190"
        stroke={c.muted}
        strokeWidth="11"
        strokeLinecap="round"
      />
      <Ellipse
        onPress={() => select("Abdômen")}
        cx={x}
        cy="102"
        rx="10"
        ry="16"
        fill={tone(status(history, "abd"))}
      />
      {[-1, 1].map((dir) => (
        <Circle
          key={dir}
          onPress={() => select("Ombros")}
          cx={x + dir * 14}
          cy="57"
          r="8"
          fill={tone(status(history, "ombr"))}
        />
      ))}
      {[-1, 1].map((dir) => (
        <Circle
          key={dir}
          onPress={() => select("Braços")}
          cx={x + dir * 22}
          cy="85"
          r="8"
          fill={tone(status(history, "bíceps|tríceps"))}
        />
      ))}
      <Ellipse
        onPress={() => select(backView ? "Costas" : "Peitoral")}
        cx={x}
        cy="70"
        rx="17"
        ry="13"
        fill={tone(backView ? back : chest)}
        opacity=".9"
      />
      <Ellipse
        onPress={() => select("Pernas")}
        cx={x - 10}
        cy="145"
        rx="8"
        ry="22"
        fill={tone(legs)}
        opacity=".9"
      />
      <Ellipse
        onPress={() => select("Pernas")}
        cx={x + 10}
        cy="145"
        rx="8"
        ry="22"
        fill={tone(legs)}
        opacity=".9"
      />
    </>
  );
  return (
    <Card>
      <Body strong>Seu corpo</Body>
      <Body>
        Estimativa visual pelo histórico recente — não é medição médica de
        recuperação.
      </Body>
      <Svg width="100%" height="210" viewBox="0 0 260 210">
        {body(70)}
        {body(190, true)}
      </Svg>
      <View style={[row, { flexWrap: "wrap" }]}>
        {Object.entries(groups).map(([m, pattern]) => (
          <Pressable key={m} onPress={() => select(m)}>
            <Text
              style={{
                color: m === focus ? c.accent : c.ink,
                paddingVertical: 8,
              }}
            >
              {m}: {status(history, pattern)}
            </Text>
          </Pressable>
        ))}
      </View>
      <Body strong>{focus}</Body>
      <Body>
        {[...new Set(names)].slice(0, 5).join(" · ") || "Sem séries concluídas"}
      </Body>
    </Card>
  );
}

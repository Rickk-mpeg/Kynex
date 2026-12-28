import { useState } from 'react';
import { Text, View } from 'react-native';
import { Choice, Actions } from '../strength/parts';
import { Body, useColors } from '../ui/kit';
import { calendarRows, dayStatus, statuses, type Daily } from './streakCalendar';

const marks = {
  activity: '✓', protected: 'P', rest: 'D', freeze: 'P', blocker: 'P',
  pending: '○', lost: '–', idle: '', future: '',
};
const week = ['S', 'T', 'Q', 'Q', 'S', 'S', 'D'];

export function StreakTimeline({ daily, compact = false }: { daily: Daily; compact?: boolean }) {
  const c = useColors();
  const [offset, change] = useState<number>();
  const rows = calendarRows(daily.today, offset);
  const month = rows[0]![6]!.slice(0, 7);
  return (
    <View style={{ gap: 8 }}>
      {!compact && (
        <Actions>
          <Choice label="Semana" selected={offset == null} onPress={() => change(undefined)} />
          <Choice label="Mês" selected={offset != null} onPress={() => change(0)} />
        </Actions>
      )}
      {offset != null && (
        <View style={{ flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' }}>
          <Choice label="‹" accessibleName="Mês anterior" onPress={() => change(offset - 1)} />
          <Text accessibilityLiveRegion="polite" style={{ flex: 1, textAlign: 'center', color: c.ink }}>
            {new Date(month + '-01T12:00:00').toLocaleDateString('pt-BR', { month: 'long', year: 'numeric' })}
          </Text>
          <Choice label="›" accessibleName="Próximo mês" disabled={offset >= 0} onPress={() => change(offset + 1)} />
        </View>
      )}
      <View style={{ flexDirection: 'row', gap: 2 }}>
        {week.map((label, i) => (
          <Text key={i} style={{ flex: 1, textAlign: 'center', color: c.muted }}>{label}</Text>
        ))}
      </View>
      {rows.map(days => (
        <View key={days[0]} style={{ flexDirection: 'row', gap: 2 }}>
          {days.map(day => {
            if (offset != null && !day.startsWith(month)) return <View key={day} style={{ flex: 1 }} />;
            const state = dayStatus(daily, day);
            const active = state === 'activity';
            const today = day === daily.today;
            const color = active ? 'white' : c.ink;
            return (
              <View
                key={day}
                accessible
                accessibilityLabel={(today ? 'Hoje, ' : '') + day.split('-').reverse().join('/') + ' · ' + statuses[state]}
                style={{
                  flex: 1, minHeight: 48, alignItems: 'center', justifyContent: 'center',
                  borderRadius: 10, borderWidth: 1, borderColor: today ? c.ink : 'transparent',
                  backgroundColor: active ? '#6938CD' : marks[state] ? c.soft : 'transparent',
                }}
              >
                <Text style={{ color, fontWeight: today ? '800' : '400' }}>{Number(day.slice(-2))}</Text>
                <Text style={{ color, fontWeight: '700' }}>{marks[state] || ' '}</Text>
              </View>
            );
          })}
        </View>
      ))}
      <Body>✓ Atividade · D Descanso · P Proteção · ○ Em aberto · – Interrupção</Body>
    </View>
  );
}

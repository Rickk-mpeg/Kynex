import { useMemo, useState } from 'react';
import { Pressable, View, Text } from 'react-native';
import type { Workout } from '../strength/model';
import { Body, Card, row, useColors } from '../ui/kit';
import { useSession } from '../features/session';
import { regions, type Region } from './muscles';
import { recovery, type Status } from './recovery';
import { Figure } from './Figure';
import { MaleBody } from './MaleBody';
import { FemaleBody } from './FemaleBody';
import { shiftDay, dayKey } from './dates';
import { Choices, Expand } from '../strength/parts';

export function BodyMap({ history, now }: { history: Workout[]; now: number }) {
  const c = useColors(),
    body = useSession().account?.body;
  const Model = body === 'female' ? FemaleBody : body === 'male' ? MaleBody : Figure;
  const [focus, select] = useState<Region>('Peitoral');
  const data = useMemo(() => recovery(history, now), [history, now]);
  const [mode, pick] = useState('Recuperação');
  const since = shiftDay(dayKey(now), -6);
  const weekly = (r: Region) => data[r].hits.filter((h) => h.day >= since);
  const direct = (r: Region) =>
    weekly(r).reduce((n, h) => n + (h.role === 'Principal' ? h.count : 0), 0);
  const scale = Math.max(1, ...regions.map(direct));
  const palette: Record<Status, string> = {
    Hoje: '#E34D58',
    'Em recuperação': '#E4AB29',
    'Janela transcorrida': '#25AD79',
    'Sem registro': c.bg === '#0F1015' ? '#746C86' : '#BBB4CC',
  };
  const shade = (r: Region) =>
    mode === 'Recuperação'
      ? palette[data[r].status]
      : mode === 'Sem registro'
        ? weekly(r).length
          ? palette['Sem registro']
          : '#F09D47'
        : direct(r)
          ? 'hsl(263, 78%, ' + (82 - (40 * direct(r)) / scale) + '%)'
          : palette['Sem registro'];
  const colors = Object.fromEntries(regions.map((r) => [r, shade(r)])) as Record<Region, string>;
  const hit = data[focus].hits[0];
  const dot = (status: Status) => (
    <View style={{ width: 11, height: 11, borderRadius: 6, backgroundColor: palette[status] }} />
  );
  return (
    <View style={{ gap: 12 }}>
      <Card>
        <Body strong>Mapa muscular</Body>
        <Choices values={['Recuperação', 'Volume', 'Sem registro']} value={mode} pick={pick} />
        {mode !== 'Recuperação' && (
          <Body>
            {mode === 'Volume'
              ? 'Últimos 7 dias · roxo mais escuro indica mais séries principais.'
              : 'Laranja indica regiões sem séries principais ou secundárias nos últimos 7 dias.'}
          </Body>
        )}
        <Body>
          {body === 'female'
            ? 'Representação feminina'
            : body === 'male'
              ? 'Representação masculina'
              : 'Representação neutra'}
        </Body>
        <View style={[row, { gap: 4 }]}>
          {[false, true].map((back) => (
            <View key={String(back)} style={{ flex: 1, alignItems: 'center' }}>
              <Model {...{ back, colors, focus, select }} />
              <Body>{back ? 'Costas' : 'Frente'}</Body>
            </View>
          ))}
        </View>
        {mode === 'Recuperação' && (
          <View style={[row, { flexWrap: 'wrap' }]}>
            {(Object.keys(palette) as Status[]).map((s) => (
              <View key={s} style={[row, { gap: 5 }]}>
                {dot(s)}
                <Text style={{ color: c.ink, fontSize: 13 }}>{s}</Text>
              </View>
            ))}
          </View>
        )}
        <View
          style={{ backgroundColor: c.bg, borderRadius: 16, padding: 14, gap: 5 }}
          accessibilityLiveRegion="polite"
        >
          <View style={[row, { gap: 8 }]}>
            {dot(data[focus].status)}
            <Body strong>{focus}</Body>
          </View>
          <Body>{data[focus].status}</Body>
          <Body>
            7 dias · {direct(focus)} séries principais ·{' '}
            {weekly(focus).reduce((n, h) => n + (h.role === 'Secundário' ? h.count : 0), 0)}{' '}
            secundárias
          </Body>
          {hit ? (
            <>
              <Body>
                Último registro · {hit.day.split('-').reverse().join('/')} às{' '}
                {new Date(hit.at).toLocaleTimeString('pt-BR', {
                  hour: '2-digit',
                  minute: '2-digit',
                })}
              </Body>
              {data[focus].hits.slice(0, 4).map((h, i) => (
                <Body key={i}>
                  {h.name} · {h.role} · {h.count} séries{h.effort ? ' · ' + h.effort : ''}
                </Body>
              ))}
            </>
          ) : (
            <Body>Sem séries identificadas para esta região.</Body>
          )}
        </View>
        <Body>
          Estimativa pelo histórico e esforço registrado. O tempo decorrido não garante recuperação
          física.
        </Body>
      </Card>
      <Expand name="Todas as regiões" detail="Consultar por nome e estado">
        {regions.map((r) => (
          <Pressable
            key={r}
            accessibilityRole="button"
            accessibilityState={{ selected: focus === r }}
            onPress={() => select(r)}
            style={[row, { minHeight: 48, flexWrap: 'wrap' }]}
          >
            {dot(data[r].status)}
            <Body strong>{r}</Body>
            <Body>{data[r].status}</Body>
          </Pressable>
        ))}
      </Expand>
      <Expand name="Como o mapa funciona" detail="Critérios da estimativa">
        <Body>
          Hoje indica um registro na data local. Depois, a janela visual parte de 36 h para
          participação principal ou 24 h para secundária. Esforço leve reduz 6 h, intenso acrescenta
          12 h. Cada série após a primeira soma 2 h, até 6 h. Registros sobrepostos em 72 h somam
          até 12 h. A janela mais longa prevalece.
        </Body>
        <Body>
          Esses intervalos organizam o desenho. Não medem o músculo nem indicam quando treinar.
          Exercícios antigos sem região reconhecida ficam fora do mapa.
        </Body>
      </Expand>
    </View>
  );
}

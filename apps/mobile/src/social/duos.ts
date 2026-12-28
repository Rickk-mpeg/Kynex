import type { Pair } from './client.web';

export type Detail = {
  best?: number;
  mineProtected: boolean;
  theirsProtected: boolean;
  canNudge: boolean;
  muted: boolean;
};

export function groupPairs(pairs: Pair[]) {
  const friends = pairs.filter(p => p.status === 'accepted');
  return {
    active: friends.filter(p => p.duo),
    received: friends.filter(p => !p.duo && p.asked === 'received'),
    sent: friends.filter(p => !p.duo && p.asked === 'sent'),
    available: friends.filter(p => !p.duo && !p.asked),
  };
}

// NULL (nenhuma participação) e false (participação em outra data) não
// informam se houve treino offline. Descreva só o que o servidor confirmou.
export function duoStatus(pair: Pair, detail?: Detail) {
  const day = (confirmed: boolean | null, protectedDay?: boolean) =>
    confirmed ? 'atividade confirmada' : protectedDay ? 'dia protegido' : 'sem confirmação';
  const mine = day(pair.mine, detail?.mineProtected);
  const theirs = day(pair.theirs, detail?.theirsProtected);
  const protectedToday = mine === 'dia protegido' || theirs === 'dia protegido';
  const combined = pair.mine && pair.theirs
    ? 'Dupla acesa hoje'
    : protectedToday
      ? 'Dia com proteção'
      : pair.mine
        ? 'Só você confirmou'
        : pair.theirs
          ? 'Só seu amigo confirmou'
          : 'Sem confirmações hoje';
  return {
    mine,
    theirs,
    combined,
    canNudge: pair.status === 'accepted' && pair.duo && !pair.theirs &&
      !protectedToday && detail?.canNudge === true && !detail.theirsProtected,
  };
}

export function untilBrasiliaMidnight(date: Date) {
  const hour = new Intl.DateTimeFormat('pt-BR', {
    timeZone: 'America/Sao_Paulo', hourCycle: 'h23', hour: '2-digit',
  }).format(date);
  const seconds = (24 - Number(hour)) * 3600 - date.getUTCMinutes() * 60 - date.getUTCSeconds();
  return (seconds + 1) * 1000 - date.getUTCMilliseconds();
}

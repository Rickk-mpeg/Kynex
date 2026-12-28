# Ofensivas na versão 0.5.7

## Como a contagem funciona

O dia individual segue a data local do término. A musculação acende a ofensiva com pelo menos um exercício válido (uma série confirmada ou o mínimo configurado nesse exercício) em uma sessão finalizada. Uma ficha parcial continua no histórico sem XP de conclusão integral; o crédito diário da ofensiva é separado. Para corrida, pedal ou caminhada com GPS, o registro finalizado precisa de pelo menos um minuto, 50 metros e dois pontos. Não é necessário compartilhar a rota. Múltiplas atividades válidas no mesmo dia contam uma vez, inclusive quando praticadas em modalidades diferentes.

Antes da configuração semanal, descanso e escudos registrados, sábados e domingos preservam a sequência sem somar atividade. Depois da configuração, os dias protegidos prolongam uma sequência já iniciada. Apenas uma atividade válida inicia a contagem e acende a chama do dia. Um descanso avulso não altera os dias da semana escolhidos.

O primeiro dia ativo perdido pode iniciar o congelamento mensal por até três dias ativos. Descanso protegido e fins de semana não gastam esse limite. Após o congelamento, o bloqueio comprado anteriormente cobre uma falta. Respeite a recuperação e as orientações do seu profissional de saúde.

## Recuperação e sincronização

O registro, o XP elegível e a chave da ofensiva ficam na mesma transação local. O hotfix da 0.5.7 recupera datas antigas pelo término e fuso registrado (data local como fallback), ignora histórico malformado na reconstrução e recompõe participações compartilhadas já sincronizadas sem reenviar histórico. Ao reabrir a tela, retomar o aplicativo ou receber mudanças, o KYNEX confere o histórico da conta e recompõe chaves diárias ausentes com as datas já gravadas. A conferência usa resumos de GPS, sem consultar rotas. Não preenche datas desconhecidas e não recria bônus, saldo ou animações de registros históricos. Os dias já fechados podem ser corrigidos quando um treino chega depois da sincronização. O fuso original da linha é preservado e bloqueios não são debitados de novo.

A contagem de atividades individuais usa o horário local. Para duplas, vale o dia de Brasília. Os dois participantes precisam estar com a conta vinculada, a amizade e a dupla aceitas, além da sincronização privada ativada. Os treinos feitos offline contam ao sincronizar, pela data de término. Um dia com treinamento válido de ambos soma um. Uma data coberta para ambos, com atividade de apenas um ou nenhum, preserva a sequência sem somar atividade. O servidor considera fins de semana e estados semanais encerrados que foram sincronizados como protegidos, congelados ou cobertos por bloqueio. Um registro avulso de descanso da 0.4 sem estado semanal não gera participação na dupla. O Social mostra apenas as confirmações do dia e a contagem, sem identificar a causa do descanso. Compartilhar o contador individual continua opcional.

## Verificação técnica

- `apps/mobile/tests/streakRepair.test.mjs` reproduz o índice ausente e o lançamento posterior ao fechamento em SQLite, com casos de reversão transacional, isolamento e repetição.
- `scripts/test-streaks.sql` usa contas sintéticas em transação revertida. `node scripts/test-db.mjs` carrega este teste automaticamente com as outras migrações e verificações SQL.
- `20261227235000_streaks.sql` mantém os contratos de acesso e o histórico de participação. Altera o cálculo privado da dupla e os gatilhos de reconciliação. Conferir o estado real do banco e validar em ambiente descartável antes da aplicação. Para reverter, desativar apenas os três gatilhos novos e restaurar a implementação anterior de `kynex_private.refresh_duo` da migração Cloud após revisão do responsável. Preservar os registros, nunca reiniciar o banco.

## Histórico da 0.3.2

O texto abaixo documenta a implementação original. A descrição acima prevalece para a 0.5.7.

### Daily streaks — 0.3.2

> [Master 0.3.2 update](MASTER_0.3.2.md) takes precedence for schema 6, activity photos, planning, protected days and rewards. Earlier test reports describe their respective snapshots.

### One qualifying activity per local date

Strength is the only implemented activity source. `validActivity` requires a finished, nonempty session and enough confirmed sets for **every** exercise. The minimum defaults to one. Repetitions, loads and optional planned targets do not gate a confirmed set. A partially recorded workout stays in history and can still contribute actual sets to the muscle map. It earns no new activity XP or daily flame. Opening a plan, generating it, starting a timer, editing, viewing the calendar and choosing a goal cannot light the flame.

Finishing a workout in one SQLite transaction saves the history snapshot, updates the idempotent XP ledger and inserts at most one streak row per owner and day. Rest can earn the existing daily 40 XP without lighting the flame. A workout on that date can still light it without duplicating the daily credit. One conditional write claims the first session's celebration. The summary shows the ignition, respects reduced motion and offers goal selection. Imported activity never replays the animation.

### Calendar and continuity

New sessions retain their completion date and device timezone. Crossing midnight assigns a session to the day it finishes. Changes of timezone affect today's boundary and future completions. Historical keys never move. The calendar walks local dates at noon, avoiding a fixed 24-hour assumption across DST. Focus, foreground, local midnight and a one-minute guard refresh the current date. Both Home and Agenda read the same store. In the historical 0.3.2 native build AMIGOS was reserved. On the 0.4 PWA it opens Social, where a separate consensual duo streak uses daily check-ins, including rest days. It never changes individual XP or streaks. See [PWA 0.4](PWA_0.4.md).

Before weekly setup, the legacy streak counts active days back to the last uncovered missed weekday. Today may still be open. Planned rest, existing shields, weekends and spent freezes bridge a gap without incrementing the count. Weekly rest is respected. A separate total counts distinct activity dates through today. A break does not erase recorded dates or achieved milestones.

### Goals and color

The first options are 7, 14 and 21 while the count is below seven. Higher imported counts skip obsolete choices. `streakGoals.ts` uses the maximum of current count, highest completed goal and pending milestone. Below 30 the choices are the next strictly higher weekly multiple, 30 and 60. At 7 this yields 14, 30 and 60. From 30 through 59 the choices are 60, 90 and 120. From 60 onward use the next, second and fourth higher multiples of 30. Deduplicate, filter above the threshold, then sort ascending. Every multiple of 30 has a unique record. If a freeze reconnects several milestones, the highest pending milestone determines the choices and one selection acknowledges the batch.

Progress is rounded to the nearest integer and clamped to 0–100. With no goal the UI offers selection instead of dividing by zero. The remaining count cannot go below zero. Active flame colors interpolate individual RGB channels with nearest-integer rounding. An inactive flame is a separate gray outline.

| Day | Color |
|---|---|
| 0–30 | #FFE451 |
| 31–60 | #FF4141 |
| 61–99 | Red to purple at (day − 60) / 40 |
| 100–149 | #AF56FF |
| 150–999 | Purple to gold in steps of (1 + floor((day − 150) / 50)) / 18 |
| 1000 and above | #FFBA18 |

### Weekly rules in schema 6

Open the flame and save zero to two protected weekdays. The initial selection applies today. Changes require 30 days between saves and start tomorrow. Saturday and Sunday are fixed. A protected date extends a live sequence by one, even without activity. Only a first eligible activity starts a sequence. Activity on any day takes precedence. A new rest annotation alone cannot protect an active date.

The first uncovered missed active date of the month opens a freeze. Count up to three missed **active** dates, skipping weekends and protected weekdays. A valid activity ends that freeze. Its start month determines the allowance. Unused monthly grants do not accumulate. A freeze spanning two months completes before a new grant can start. Use an already purchased blocker for one further missed active date if no freeze is available. A loss stops consumption. Closing a day writes the local date, timezone, count, state and freeze start atomically with inventory. Reopening cannot consume twice. Configure from the flame to switch to the new rules.

### Legacy freezes before weekly setup

The local balance starts at two, with a cap of three. A newly rewarded weekly review restores one if below the cap. Legacy credits remain separate from purchased blockers. In Agenda, confirm a single eligible past weekday without activity or protection. A unique debit and an immutable Protegido event are committed together. The transaction prevents replay and rejects future dates, weekends, invalid dates, rest, existing protection and empty balances. Existing manual holiday or pause shields remain separate. Protection gives neither XP nor an active day.

### Calendar refresh and completion

Agenda renders its events, confirmed history and daily flame from one Journey snapshot. The selected day follows local midnight until a different date is selected. Browsed dates remain civil dates when the timezone changes. A newly recorded past protection can reconnect a goal. Reconcile that goal and its milestones in the same save operation without inserting activity or spending a freeze. A rounded percentage stays at most 99 while a day remains.

## Experiência 0.5.8

A rota /ofensiva consulta os registros de Journey e continuidade. O feedback ocorre na transição elegível, uma vez por dia. O calendário distingue treino, proteção, descanso, perda, dia futuro e ausência de registro. /ofensiva-amigos usa as amizades canônicas. O recorde compartilhado só usa contadores observados na dupla atual e não inventa histórico anterior. A configuração local é separada pelo UUID. Mudanças offline ficam pendentes de confirmação. O servidor consulta a participação e as proteções sincronizadas antes de aceitar um toque, sem expor o motivo da proteção. Os detalhes e limites estão no [guia](COMMUNITY_GUIA.md).

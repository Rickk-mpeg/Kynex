# KYNEX 0.3 — Journey

Versão Android focada em transformar o histórico de musculação em rotina diária.

## Entrega
- Agenda mensal local com treino, descanso planejado e dia protegido.
- Home com próximo treino, ofensiva, nível e XP.
- XP de treino concluído derivado do histórico, sem premiar carga, duração ou excesso de sessões.
- Ofensiva respeita descanso planejado e fins de semana sem treino; dias explicitamente protegidos não quebram a sequência.
- Mapa corporal frontal/traseiro com estado estimado a partir do último estímulo. A interface informa que não é medição médica.
- SQLite schema 3 com registros Journey isolados por proprietário.
- Android permanece a única plataforma declarada. Nenhum serviço pago foi adicionado.

## Fora da 0.3
GPS/corrida, treinador por voz, Health Connect, Wear OS/Galaxy Watch, widgets, Social e IA continuam fora do escopo.

## Validação
Antes de integrar: lint, TypeScript, testes existentes e teste físico Android. A 0.2 permanece como base e não deve ser apagada até a 0.3 ser validada.

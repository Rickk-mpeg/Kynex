# Ordem de serviço 08 — Musculação e fichas

Modelo inicial recomendado: 6.2 Sol Medium. Ver MODEL_ROUTING para alternância autorizada. Dependências: 02,05.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
Auditar treino ativo, séries, cronômetro, recuperação e conclusão/SQLite. Duplicação, ordenação, substituição sem apagar séries, notas privadas, revisões, import/export versionado com prévia/validação de IDs e ownership. Definir contrato de ficha com 06 antes do compartilhamento. Busca pt-BR, aliases, equipamento e grupos com 09. Sem prescrições de dieta, intensidade ou metas físicas.

## Requisitos de propriedade
- R37: Correção de bugs no registro de treinos
- R38: Duplicação de fichas
- R39: Reordenação de exercícios
- R40: Substituição de exercícios durante o treino
- R41: Notas pessoais por exercício
- R42: Notas gerais por treino
- R43: Histórico de alterações nas fichas
- R44: Melhoria da busca de exercícios
- R47: Importação e exportação de fichas

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Não publicar produção neste módulo.

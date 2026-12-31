# Ordem de serviço 07 — Ofensivas e gamificação

Modelo inicial recomendado: 6.2 Sol High. Ver MODEL_ROUTING para alternância autorizada. Dependências: 02,05,06.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
Motor individual/dupla, fuso, meia-noite, offline, múltiplos dispositivos, idempotência, história/calendário, configuração inicial e celebração sem repetição, estado dos amigos. Preservar dias de descanso e contadores legítimos, sem inventar dias ou exigir exercício por XP. Lembretes/toques opcionais, consentidos, silenciáveis, com limites e movimento reduzido; desligar gamificação sem afetar treino ou dados.

## Requisitos de propriedade
- R28: Validação das ofensivas individuais
- R29: Validação das ofensivas compartilhadas
- R30: Correção das animações e telas de ofensiva
- R31: Histórico de ofensivas
- R32: Calendário de ofensivas
- R33: Configuração de lembretes opcionais
- R34: Proteção dos dias de descanso
- R35: Controle de notificações de amigos
- R36: Opção de desativar a gamificação

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Não publicar produção neste módulo.

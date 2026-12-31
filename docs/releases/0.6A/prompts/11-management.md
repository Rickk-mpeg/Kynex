# Ordem de serviço 11 — Administração, suporte e flags

Modelo inicial recomendado: 6.2 Sol High. Ver MODEL_ROUTING para alternância autorizada. Dependências: 05,06,10.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
Configurações sem redesign; controles de aviso, conta, privacidade, sync e backup. FAQ, feedback/bugs com prévia de diagnóstico optativo e redigido, changelog/versão/build reais. Admin autorizado no servidor, métricas agregadas, fila de feedback/bugs/denúncias/moderação, log de ações; sem acesso irrestrito a mensagens ou saúde. Flags auditadas, defaults offline seguros, rollout/kill switch, nunca substituir RLS.

## Requisitos de propriedade
- R59: Central de configurações organizada
- R60: Controle individual de notificações
- R61: Central de ajuda
- R62: Envio de feedback
- R63: Envio de relatório de bugs
- R64: Changelog dentro do aplicativo
- R65: Identificação da versão e build
- R66: Painel administrativo básico
- R67: Feature flags para ativar funcionalidades gradualmente

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Não publicar produção neste módulo.

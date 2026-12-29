# Ordem de serviço 01 — Auditoria e arquitetura

Modelo inicial recomendado: 6.3 Astra High. Ver MODEL_ROUTING para alternância autorizada. Dependências: nenhuma.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
Inventariar telas, rotas, tokens, componentes, lógica, repositórios, schema, RPC, migrações, CI, Cloudflare, Supabase correto, integrações e cotas; classificar todos os IDs com arquivo/linha e evidência. Reconciliar divergências históricas e produção, definir contratos, plano de dependências, arquivos e rollback. Separar lógica de UI somente quando necessário, sem redesign.

## Requisitos de propriedade
- R68: Separação da interface e da lógica de negócio
- R69: Inventário de telas e componentes
- R70: Centralização dos tokens de design
- R71: Padronização da estrutura de componentes
- R72: Mapeamento dos fluxos de navegação
- R73: Remoção segura de código obsoleto
- R74: Documentação da arquitetura
- R75: Atualização do roadmap

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Não publicar produção neste módulo.

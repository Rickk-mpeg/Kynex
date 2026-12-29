# Ordem de serviço 12 — Auditoria final e publicação

Modelo inicial recomendado: 6.3 Astra High. Ver MODEL_ROUTING para alternância autorizada. Dependências: 01–11.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
Revisar 77 IDs, regressão e integração, docs/REDESIGN_HANDOFF_0.6.md com telas, fluxos, estados, tokens, dependências e acessibilidade. Completar roadmap, requisitos, README, changelog, arquitetura; CI/E2E/SQL verde, cotas e rollback, migrações autorizadas e compatíveis. Publicar via main/Cloudflare só se seguro; conferir release.json, HTML/meta, rotas, PWA/cache e Auth autorizado. Bloqueio crítico impede publicação; Google, revisão jurídica, aparelhos reais e homologação devem ser explícitos. Não iniciar redesign.

## Requisitos de propriedade
- R77: Publicação estável da 0.5.9 (renomeada 0.6A)

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Somente esta etapa pode publicar com autorização existente, gates e rollback. Não publicar se faltarem condições críticas.

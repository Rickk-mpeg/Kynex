# Ordem de serviço 03 — Landing, SEO e Google

Modelo inicial recomendado: 6.2 Sol Medium. Ver MODEL_ROUTING para alternância autorizada. Dependências: 01,02.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
Landing sem login, identidade e slogan, explicação real, acesso/cadastro, links legais, suporte e status medido ou desconhecido. Coordenar política com 04. Preservar origem, deep links, callbacks OAuth, manifest e instalação PWA; não forçar reinstalação. Sitemap só páginas públicas, robots/noindex não substituem autorização, canonical e Open Graph. Preservar metatag, escopos mínimos; conferir Google Auth Platform e documentar submissão/aprovação externa sem fingir aprovação.

## Requisitos de propriedade
- R01: Landing page pública do KYNEX
- R04: Finalização da verificação de branding do Google
- R05: Sitemap e robots.txt
- R06: SEO e prévia de links compartilhados
- R07: Página pública de suporte e contato
- R08: Página de status dos serviços

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Não publicar produção neste módulo.

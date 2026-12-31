# Ordem de serviço 10 — Sincronização, backup e PWA

Modelo inicial recomendado: 6.3 Astra High. Ver MODEL_ROUTING para alternância autorizada. Dependências: 02,05,08.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
Fila/ownership, retries, conflitos, timestamps e snapshots; status/manual sync com feedback. Backup versionado, prévia, restore transacional/idempotente e teste descartável. PWA detectar release, avisar/ativar sem recarregar treino; cache público, preservar instalação, offline e rollback. Otimizar mídia sem apagar referências; auditar RLS/storage/RPC/Realtime e cotas. Não reaplicar SQL histórico, projeto correto antes de escrita.

## Requisitos de propriedade
- R48: Validação offline-first
- R49: Prevenção de duplicação de registros
- R50: Prevenção de perda de dados
- R51: Indicador de status da sincronização
- R52: Sincronização manual
- R53: Backup e restauração de dados
- R54: Melhoria da atualização automática da PWA
- R55: Aviso de nova versão disponível
- R56: Otimização do armazenamento de imagens
- R57: Auditoria das permissões do Supabase
- R58: Validação dos limites dos serviços gratuitos

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Não publicar produção neste módulo.

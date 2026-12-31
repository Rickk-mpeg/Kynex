# Ordem de serviço 06 — Social, mensagens e grupos

Modelo inicial recomendado: 6.3 Astra High. Ver MODEL_ROUTING para alternância autorizada. Dependências: 02,05; contrato de fichas com 08.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
Reproduzir bugs 0.5.8; texto/foto, ordenação, idempotência, Realtime/reconexão; leitura com privacidade, digitação efêmera rate-limited, respostas autorizadas, silenciamento independente, papéis/revogação. Fichas explícitas a amigos aceitos como cópia independente sem notas/histórico, coordenar contrato com 08. Conquistas opt-in sem pressão/rankings. Perfil privado, bloqueio persistente, denúncia, restrição a contato indesejado e segurança de menores; RLS/RPC autoritativos e testes de acesso negado.

## Requisitos de propriedade
- R17: Correção de bugs restantes da 0.5.8
- R18: Validar mensagens e envio de fotos
- R19: Indicador de mensagem lida
- R20: Indicador de usuário digitando
- R21: Respostas a mensagens específicas
- R22: Silenciar conversas e grupos
- R23: Validação das permissões dos grupos
- R24: Compartilhamento de fichas entre amigos
- R25: Compartilhamento opcional de conquistas
- R26: Controle de visibilidade do perfil
- R27: Bloqueio e denúncia de usuários

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Não publicar produção neste módulo.

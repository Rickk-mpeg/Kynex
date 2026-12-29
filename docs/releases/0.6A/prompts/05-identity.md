# Ordem de serviço 05 — Autenticação e contas

Modelo inicial recomendado: 6.3 Astra High. Ver MODEL_ROUTING para alternância autorizada. Dependências: 01,02,04.

Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.

## Missão
UUID canônico, perfil local, PKCE e vínculo legado. Cadastro, recuperação, Google autorizado, sessão expirada, logout e troca de dispositivo/conta. E-mail/senha com reautenticação e confirmação; perfil/avatar sincronizados; sessões/dispositivos apenas se verificáveis/revogáveis; preferências privadas, exportação portável do próprio sujeito; exclusão explícita, retenção e mídia; testes descartáveis, sem contornar MFA/CAPTCHA.

## Requisitos de propriedade
- R09: Validar login Google em produção
- R10: Validar recuperação de senha
- R11: Sincronização de perfil entre dispositivos
- R12: Alteração de e-mail e senha
- R13: Gerenciamento de dispositivos conectados
- R14: Exportação dos dados pessoais
- R15: Exclusão definitiva da conta
- R16: Preferências de privacidade da conta

## Aceitação e entrega
Para cada requisito: diagnóstico atual com arquivo/linha ou evidência, implementação mínima compatível (ou comprovação de já existente), caso positivo e negativo quando aplicável, testes reais e status individual. Execute as verificações afetadas e regressão essencial sem remover testes. Registre SHA, diff, evidência, resultado, limitação e bloqueios em TASKS, QA_REPORT e CHECKPOINT; se faltar ambiente, indicar validação manual sem alegar aprovação. Informe modelo real e próximo recomendado, não avance automaticamente para módulo que dependa de bloqueio crítico.
Não publicar produção neste módulo.

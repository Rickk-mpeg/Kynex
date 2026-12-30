# Homologação e publicação 0.6A

Estado em 30/12: candidata integrada, PR #18 em rascunho; produção anterior preservada. SHA de código remoto feb85475971754fe8c14f00b0708551c329c2e6a, árvore idêntica a 99e64b3 local. Nenhum deploy novo.

1. Responsável confirma identificação pública do controlador, canal de direitos, retenção, proteção de menores, moderação e revisão dos termos/privacidade. Não remover marcadores sem registro aprovado.
2. Reconectar o conector Supabase ao projeto correto ujjanxahcznhbwvvwcgx. Consulta de catálogo 30/12 confirmou ausência de community_api, grupos, review_cases, support_flags e histórico CLI. O painel confirma plano Free. Fazer inventário de objetos e grants, verificar backup recuperável e executar community-preflight.sql somente leitura. Não fazer db push/reset sobre histórico não reconciliado.
3. Reconciliar, em ambiente descartável, a base existente até 055000 e as migrações compatíveis de 061000 em diante, incluindo Community, exportação e complementos 0.6A. Validar integridade, RLS e contas sintéticas. Não reaplicar migrações comprovadamente já instaladas. Planejar rollback de frontend e compatibilidade de schema; dados novos nunca devem ser removidos por rollback automático.
4. Confirmar o uso e cotas Cloudflare/GitHub (conector Cloudflare solicita reconexão para assinatura), SMTP externo e Google OAuth/branding. Avaliar as pendências de dispositivos, media e Realtime descritas em TASKS.
5. Após revisão, validar CI do SHA final e homologação em duas contas/aparelhos autorizados, usar artefato web de preview da própria CI. Confirmar que configuração de produção aponta ao projeto correto, com chave publicável.
6. Só então aplicar adições reconciliadas, validar funcionamento, mesclar a main e acompanhar o deploy Cloudflare existente. Conferir release.json, metatag, rotas, service worker e smoke Auth em produção. Se falhar, restaurar deployment anterior conhecido, sem remover tabelas ou dados. Registrar SHA, versão, deployment e resultados.

Cloudflare antes da alteração: deployment 99b25782-7519-4765-a79f-f7d1bd48dac9, versão 5d1a64f8-8d01-4819-995c-653edeca8891 a 100%. Sem alteração.

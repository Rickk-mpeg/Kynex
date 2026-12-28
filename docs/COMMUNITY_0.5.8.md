# Community 0.5.8 • checkpoint de implementação

Branch `feature/community-0.5.8`. O SHA de retomada é a ponta da branch (ver histórico Git). Base e main auditadas em 28/12/2026, `c7d97967ccc08c087e86d61463fff5a5aca5b1b9`. Produção 0.5.7, release.json c7d97967ccc0, Cloudflare 403215d2-13d4-4b1b-8312-85af8dbc740e a 100%. Manter essa publicação até homologar. Não iniciar 0.5.9 ou 0.6.

## Auditoria inicial e execução

- Leitura de AGENTS, requisitos, roadmap, arquitetura, PWA, estabilização, código, workflow e migrações. Confirmado desvio para /social no botão Amigos web. A chama e a celebração parcial já existem. Usar o índice e o motor corrigidos, sem recriar o XP.
- O conector Supabase apresenta outro projeto e nega acesso ao alvo. Consulta de catálogo no painel do projeto ujjanxahcznhbwvvwcgx, plano Free, confirmou 12 MB, 15 tabelas com RLS, políticas Perfil privado, archive_owner e own_signal, RPCs de conta, inbox e sincronização, activity_day, zero buckets e ausência da tabela de histórico da CLI. Não executar db push nem reaplicar as 13 migrações de base.
- Pendências externas da 0.5.7 incluem OAuth, recuperação real, mídia, instalação offline, dispositivos, revisão jurídica e cotas. npm ci concluído. test:auth exige Supabase local e chave pública local ausentes.
- Primeiro integrar telas em apps/mobile, preferências por conta, notificações e RPC aditiva com testes SQL descartáveis. Depois grupos e conteúdo privado. Validar em CI, SQL, sessões isoladas, aparelhos e produção antes de declarar entrega. Custo adicional previsto zero, monitorar 60/80/90/100%. Em falha de publicação voltar ao Worker anterior mantendo dados e migrações compatíveis.
- Agentes de painel individual, duplas e backend de notificações em andamento. Nenhuma migração aplicada, nenhum usuário real alterado. Para retomar, conferir diff contra a base, testes e notas abaixo.

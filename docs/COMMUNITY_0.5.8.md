# Community 0.5.8 • checkpoint de implementação

> Registro histórico preservado. Depois dos eventos descritos abaixo, a main foi publicada como 0.5.8-rc.1 e recebeu hotfix #16 (b1c5c2a1ec20, conferido por release.json em 28/12/2026). Isso não comprova aplicação das migrações nem homologação. A próxima versão aprovada é [0.6A Foundation Lock](releases/0.6A/README.md), antiga proposta 0.5.9.

Branch `feature/community-0.5.8`. O SHA de retomada é a ponta da branch (ver histórico Git). Base e main auditadas em 28/12/2026, `c7d97967ccc08c087e86d61463fff5a5aca5b1b9`. Produção 0.5.7, release.json c7d97967ccc0, Cloudflare 403215d2-13d4-4b1b-8312-85af8dbc740e a 100%. Manter essa publicação até homologar. Não iniciar 0.5.9 ou 0.6.

## Auditoria inicial e execução

- Leitura de AGENTS, requisitos, roadmap, arquitetura, PWA, estabilização, código, workflow e migrações. Confirmado desvio para /social no botão Amigos web. A chama e a celebração parcial já existem. Usar o índice e o motor corrigidos, sem recriar o XP.
- O conector Supabase apresenta outro projeto e nega acesso ao alvo. Consulta de catálogo no painel do projeto ujjanxahcznhbwvvwcgx, plano Free, confirmou 12 MB, 15 tabelas com RLS, políticas Perfil privado, archive_owner e own_signal, RPCs de conta, inbox e sincronização, activity_day, zero buckets e ausência da tabela de histórico da CLI. Não executar db push nem reaplicar as 13 migrações de base.
- Pendências externas da 0.5.7 incluem OAuth, recuperação real, mídia, instalação offline, dispositivos, revisão jurídica e cotas. npm ci concluído. test:auth exige Supabase local e chave pública local ausentes.
- Primeiro integrar telas em apps/mobile, preferências por conta, notificações e RPC aditiva com testes SQL descartáveis. Depois grupos e conteúdo privado. Validar em CI, SQL, sessões isoladas, aparelhos e produção antes de declarar entrega. Custo adicional previsto zero, monitorar 60/80/90/100%. Em falha de publicação voltar ao Worker anterior mantendo dados e migrações compatíveis.
- Agentes de painel individual, duplas e backend de notificações em andamento. Nenhuma migração aplicada, nenhum usuário real alterado. Para retomar, conferir diff contra a base, testes e notas abaixo.

## Retomada — etapa 1

O ambiente preservou os arquivos não enviados da sessão anterior. Painel individual com calendário semanal/mensal, recorde histórico e estado local, confirmação diária de musculação/GPS com controle de repetição, rota dedicada /ofensiva-amigos, gestão de convites, preferências locais por UUID com sincronização, regras de toque consentido e central de avisos implementados na candidata. A preferência de lembrete é apenas na tela inicial em primeiro plano. O toque é opcional, neutro e limitado por dupla; os dias offline ainda não sincronizados não são conhecidos pelo servidor. Nenhuma alteração no motor de contagem ou XP. Sem cobrança.

Resultados de retomada: typecheck e lint sem erro na primeira execução; npm test 167 testes Node e 31 Jest; test:ios 31 Jest; SQL PGlite 14 migrações e 10 scripts após corrigir ambiguidade do teste e verificar proteção dos dois participantes. Testes simulados, não sessões de produção. Revisão final das novas mudanças ainda necessária. Nenhum deploy nem migração de produção executados. Grupos e interface em desenvolvimento separado. Pendentes: feed ampliado, chat coletivo e mídia, calendário/eventos, moderação integral, push, QA com Auth real, CI e publicação. Não elevar a versão pública antes dos critérios de aceitação.

## Retomada — etapa 2 (candidata 0.5.8-rc.1)

- Agentes efetivos nesta etapa: streakqa (correção e QA backend de ofensiva; conteúdo coletivo), groups (permissões, convites, avatares, calendário e QA SQL), groupui (interfaces e testes). Orquestração integrou rotas, preferências, notificações, feed de amigos e documentação.
- Grupos privados, limite inicial por grupo 20, convite a amizade aceita, expiração, papéis, transferência e administração. A conta canônica continua a mesma. Bloqueio restringe conteúdo do grupo aos usuários em conflito; não divulga o motivo. Saída, silenciamento e denúncia continuam disponíveis. Proprietário pode excluir ou aguardar a separação; na exclusão de conta, sucessão determinística (admin mais antigo, depois membro mais antigo). Grupo vazio removido.
- Chat e feed de grupo: conteúdo textual, foto RGB 240×240 sem metadados ou URLs públicas, limites de 150 entradas e 10 mídias/dia por conta, nonce idempotente, leitura, paginação, reações, comentários, denúncia e moderação. Imagem permanece no banco privado para manter o padrão atual (zero buckets na auditoria). Não prometer apagar cópias externas.
- Feed de amigos estende posts/responses existentes, publicação textual ou modalidade escolhida com foto opcional e prévia, paginação e acesso pelas amizades aceitas. Denúncias são restritas à equipe de operação no banco. Preferências de notificação, silêncio e avisos genéricos. Realtime usa social_signal, sem texto privado.
- Calendário coletivo independente, nome, descrição, horário, fuso, edição, cancelamento, resposta de presença, opção exportar .ics com título genérico. Não afeta treinos/XP. Limite 200 eventos por grupo; paginação 20. Avisos encaminham à seção Grupos, não ao evento exato.
- Limitações abertas: rascunhos em memória; sem Web Push, lembrete apenas em primeiro plano; deep links sociais por seção; sem painel dedicado de moderação/retenção, sem revisão jurídica; métricas de cotas e retenção de mídia exigem revisão; falta homologação Auth real, sessões QA de produção e dispositivos reais. Testes SQL PGlite não equivalem ao banco de produção. Candidata não foi publicada; migrações 20261228061000 a 20261228065000 não aplicadas. Acesso pelo conector Supabase ao projeto correto negado anteriormente; não usar projeto alternativo. Nenhum dado existente foi alterado ou cobrança ativada.
- Evidência: suíte descartável 18 migrações e 14 scripts SQL aprovada, incluindo grupo, eventos, conteúdo e feed de amigos. Build web local 0.5.8-rc.1 e check-release aprovados (52 caminhos). SHA de build local reflete a base local; não é evidência de implantação. Produção reconferida 0.5.7 build c7d97967ccc0. Antes de merge, rodar CI no SHA da candidata, testar Auth/isolamento reais e revisão de políticas/cotas e mídia, validar migrações no projeto correto e revisão jurídica, só então publicar. Não avançar 0.5.9.

## QA e ponto de retomada — candidata integrada

PR rascunho [#15](https://github.com/Rickk-mpeg/Kynex/pull/15), head inicial a388a5ba55156a9f74fed4f23407ff4c02e7c5ae, main intacta. Status do CI precisa ser conferido na ponta atual. Não mergear por número da versão.

| Critério | Estado e evidência |
| --- | --- |
| A–G Ofensiva individual, confirmação, histórico, configuração, dupla e Amigos | Implementado e validado localmente (Node/Jest e SQL). Aguardar validação manual PWA e duas sessões reais. |
| H Toque | Implementado e validado em SQL descartável: consentimento, limite, silêncio, proteção e bloqueio. Estado de atividade offline só conhecido após sincronização. |
| I–J Grupos, convites, permissões | Implementado e validado em SQL e Jest; validação real pendente. |
| K–N Chat, feed, consentimento, reações/comentários | Implementado e validado em SQL descartável; Jest de grupos, validação manual adicional do feed de amigos e upload de fotos. |
| O Avisos | Implementado, aguardando validação manual. Sem Web Push. Links por seção, não por registro específico. |
| P Moderação e privacidade | Parcialmente implementado; bloqueio, denúncia, mute e remoção testados. Falta procedimento operacional de revisão, política de retenção e revisão jurídica. |
| Q Eventos | Implementado e validado em SQL descartável, interface aguardando homologação manual. |
| R–T Isolamento, dados e offline | Implementado e validado em testes SQL/SQLite; confirmação real em produção ainda pendente. Rascunhos em memória, não persistentes entre reaberturas. |
| U Infraestrutura | Nenhum serviço pago introduzido; cotas efetivas precisam ser reconferidas. |
| V Testes | npm ci anterior passou; typecheck passou; lint sem erros; npm test 169 Node e 38 Jest, test:ios 38 Jest, 18 migrações/14 scripts SQL, build:web + check-release 52 caminhos. test:auth bloqueado por falta de instância local/configuração. |
| W Publicação | Bloqueado até validar migrações e CI, revisão de segurança e integração Auth. Produção verificada 0.5.7. |
| X Limitações | Registradas neste checkpoint. |

### Próxima sessão

1. Verificar CI do PR, resolver avisos/erros reais. Revisar autorização em cada RPC, volume de bytea e expiração/retensão de denúncias, revisão humana de moderação e circunstâncias de bloqueio.
2. Verificar projeto Supabase ujjanxahcznhbwvvwcgx. Criar contas sintéticas via Auth autorizado com credenciais seguras fora do Git; validar sessões isoladas e acesso negado, mídia e grupos, configurações e offline. Não usar contas pessoais. Não reaplicar migrations históricas. Ensaiar as cinco adições em ambiente descartável, conferir cotas, backup e compatibilidade. 
3. Homologar manualmente PWA nos dispositivos, atualização e chat/feed, revisar política/termos, completar pendências aceitas. Só depois atualizar metadados para 0.5.8 final e aplicar migrações aditivas, fazer merge, verificar Worker, release.json, smoke tests e rollback se necessário. Manter 0.5.9 e 0.6 fora do escopo.

## Retomada após e2234fb

CI 52312504501 verde na candidata anterior, produção ainda 0.5.7 c7d97967ccc0. Confirmada recusa do conector no projeto correto. Nenhuma alteração remota de banco. A candidata vincula a sessão conferida aos envios de Social e Community e mantém o maior contador efetivamente observado na dupla atual, sem inventar recordes anteriores. Alteração na 061000 ainda inédita em produção. Em execução revisão privada, destinos dos avisos, rascunhos e homologação de Auth em ambiente local descartável. A ponta da branch e o diff contra main identificam o commit e os arquivos para retomada.

### Checkpoint de integração local após 76f979d

- Teste real de autenticação local com PostgreSQL 17.12, GoTrue 2.186.0, PostgREST 13.0.7, roteador de loopback e Mailpit. Aplicadas todas as migrações em banco novo isolado. Passaram npm run test:auth (PKCE, cadastro, login, recuperação e troca de senha) e node apps/mobile/tests/community.local.mjs (duas sessões de Auth simultâneas com senhas aleatórias apenas na memória, conta canônica, amizade, toque consentido e repetição negada, duas caminhadas fictícias com reenvio e um dia de dupla, mensagem, grupo, foto, feeds separados, interação, evento e presença, bloqueio e negativa após saída). As contas de teste são descartáveis. Sem envio externo de e-mail ou criação de usuários na produção. Não cobre gateway hospedado, OAuth ou Realtime real.
- Agentes de rascunhos e moderação recuperaram as mudanças no novo ambiente. Rascunhos limitados aos 12 destinos mais recentes por sessão da aba. Limpeza ao sair ou mudar de conta, nova tentativa com o mesmo identificador até edição. Fila, decisão, retenção e correção da exclusão de conta descritas em [Moderação](MODERACAO.md). Revisão jurídica e identificação do operador no provedor continuam pendentes. Sem migração ou publicação de produção.

### Links, silêncio e limites após 2c11f57

Agente links2 implementou destino autorizado para avisos, ocultação de nomes após bloqueio e sinal de revogação. Convites abrem a lista, conversa ou feed abrem a área e evento abre o item. Chromium headless em 390 × 844, API encaminhada ao ambiente isolado, sem Realtime nem service worker, passou por login, rota /ofensiva-amigos, grupo, mensagem com recarga e prévia do feed de amigos. Depois dessa rodada, acrescentados rascunhos de conversa privada, silêncio independente de conversa e atividades dos grupos e reserva lógica configurável de 64 MiB para novas fotos e avatares coletivos e imagens do feed de amigos. Recusa crescimento a partir de 90%. Testes SQL locais passaram. QA independente identificou necessidade de preservar bloqueio ao recriar o Social e limitar a foto do autor aos amigos atuais. Corrigir antes da publicação.

### Correções após dd573f1

QA independente qa58 apontou três riscos. Implementados bloqueio entre integrantes sem amizade, retenção do bloqueio por UUID canônico na recriação do perfil Social e avatar restrito ao próprio autor ou amigo aceito que permanece no grupo. Adicionada denúncia individual de mensagem recebida, com evidência limitada e sem bloqueio forçado. A rota Social com parâmetros de navegação conhecidos pode reabrir offline usando somente o HTML genérico. Não são armazenados parâmetros ou respostas privadas pelo service worker. Nova execução Auth local e duas sessões isoladas aprovada, inclusive denúncia negada ao autor e repetição aceita do destinatário. Migrações da candidata ainda não aplicadas em produção.

## Estado de retomada vigente em 28/12/2026

Este registro substitui as pendências históricas já resolvidas acima. [Relatório e matriz A a X](COMMUNITY_QA_0.5.8.md). Último código do aplicativo e banco em 238494c69cf34ca8fb61e4e9abddca736da001cb, CI 52370520847 aprovado. Esta revisão inclui documentação e scripts/community-preflight.sql integrado a scripts/test-db.mjs. Obter o SHA exato do checkpoint na ponta de feature/community-0.5.8 e a lista de arquivos com git diff --name-only origin/main...HEAD. Sem implementação concorrente em andamento.

As nove adições de 061000 a 073000 estão versionadas, sem aplicação em produção. 22 migrações, pré-verificação e 18 scripts SQL aprovados no ambiente descartável. Testes Node, Jest, Auth local real, integração com duas contas, Chromium com service worker e compilação web passaram. Confirmar o CI do SHA mais recente. Próxima ação no ambiente autorizado é restaurar acesso ao projeto correto, conferir histórico e catálogo antes das adições e homologar permissões, Realtime e PWA instalada. Ver condições de publicação no relatório. Produção preservada em 0.5.7. Não iniciar 0.5.9.

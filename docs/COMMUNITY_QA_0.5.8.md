# Community 0.5.8 — implementação e QA de 28/12/2026

## Decisão

Manter a candidata 0.5.8-rc.1 na branch feature/community-0.5.8 e o [PR 15](https://github.com/Rickk-mpeg/Kynex/pull/15) em rascunho. Nenhum merge, alteração de conta pessoal, pagamento, gravação de dados de produção ou implantação nesta rodada. A versão pública confirmada em [release.json](https://kynex.hcordeirobrito.workers.dev/release.json) é 0.5.7, build c7d97967ccc0. A Cloudflare reportou a versão 403215d2-13d4-4b1b-8312-85af8dbc740e com 100% do tráfego. A main auditada é c7d97967ccc08c087e86d61463fff5a5aca5b1b9.

A retomada partiu de e2234fb. O [CI do último código de aplicativo e banco](https://github.com/Rickk-mpeg/Kynex/actions/runs/52370520847) passou em 238494c69cf34ca8fb61e4e9abddca736da001cb. A atualização de documentação e verificação prévia tem SHA próprio, consultável na ponta da branch. Ver [checkpoint](COMMUNITY_0.5.8.md), [guia](COMMUNITY_GUIA.md), [banco](DATABASE_SCHEMA.md) e [moderação](MODERACAO.md).

## Critérios

Validação local indica o ambiente em que o teste passou. Não comprova implantação. Os testes móveis de Jest usam módulos nativos simulados.

| ID | Situação | Evidência ou pendência |
|---|---|---|
| A | Implementado e validado | Regressão local do cálculo, histórico, duplicatas e descanso. Motor e XP preservados |
| B | Implementado e validado | Testes de confirmação diária, chama e resumo. Avaliação visual em aparelho pendente |
| C | Implementado e validado | Calendários, estados diários e recorde calculados dos registros locais |
| D | Implementado e validado | Chromium confirmou pular, recarregar, salvar offline e reconectar |
| E | Implementado e validado | Duas sessões locais, uma data compartilhada após reenvio. Recorde observado desde a adoção da candidata |
| F | Implementado e validado | Chromium abriu /ofensiva-amigos pelo botão Amigos |
| G | Implementado e validado | Testes de separação entre convites, amizades disponíveis e duplas |
| H | Parcialmente implementado | Consentimento, silêncio, bloqueio, limite e proteção testados. O servidor desconhece alterações ainda offline |
| I | Implementado e validado | Criação, gestão, transferência e saída testadas localmente |
| J | Implementado e validado | Convite, aceite, expiração, limite e papéis em SQL, convite também em navegador |
| K | Implementado, aguardando validação manual | Envio, nova tentativa e leitura de foto sintética via API, texto e recarga no Chromium. Galeria de aparelho e Realtime hospedado pendentes |
| L | Implementado e validado | Feeds separados, postagem, remoção e controle de leitura em banco local |
| M | Implementado e validado | Escolha do destino, modalidade e prévia. Sem publicação automática do treino |
| N | Implementado e validado | Comentários e reações com autorização e deduplicação em testes SQL |
| O | Implementado, aguardando validação manual | Central, leitura, destino, silêncio e categorias. Entrega por Realtime hospedado pendente |
| P | Implementado, aguardando validação manual | Bloqueio persistente, silenciamento independente, denúncia individual e fila privada testados. Falta validar o operador no provedor |
| Q | Implementado, aguardando validação manual | Evento, edição, cancelamento e respostas em SQL, aviso e presença no Chromium. Importação .ics em aparelho pendente |
| R | Implementado, aguardando validação manual | Negativas em API local e SQL, inclusive mídia após saída. Revalidar permissões do ambiente hospedado |
| S | Bloqueado | Produção intocada. Falta ensaio da migração sobre base equivalente à hospedada e confirmação de preservação |
| T | Implementado e validado | Suítes do treino local, cache e reabertura da PWA no Chromium sem rede. Instalação física pendente |
| U | Implementado e validado | Nenhum serviço pago ativado. Medição integral de cotas dos provedores ainda pendente |
| V | Implementado e validado | Comandos locais e CI do código aprovados. Verificar sempre o CI da ponta antes do merge |
| W | Bloqueado | Produção ainda é 0.5.7 |
| X | Implementado e validado | Limitações, evidências e pontos de retomada registrados |

## Regressão e segurança

- npm ci, typecheck e lint aprovados. npm test passou com 169 casos Node e 43 Jest. test:ios passou com 43 execuções Jest correspondentes. npm audit --audit-level=high passou com um aviso baixo em node-forge. Verificador de segredos passou. Nenhum resultado de Jest representa um teste em celular.
- PGlite aplicou 22 migrações, incluindo 13 históricas somente no banco novo e nove da candidata. Passaram a verificação de catálogo e 18 scripts SQL. Testes adicionais com até quatro identidades simuladas validaram permissões, bloqueios, saídas, relatos, cotas e restrições de administração.
- PostgreSQL 17.12, Supabase Auth 2.186.0, PostgREST 13.0.7 e Mailpit isolados com roteamento local. npm run test:auth passou com PKCE, login, confirmação e recuperação. community.local.mjs passou com dois clientes simultâneos, dados fictícios e credenciais aleatórias temporárias. Não foram preservadas senhas nem criadas contas no projeto hospedado.
- Build web e check-release aprovados, 52 caminhos em 238494c69cf3. Chromium headless em 390 × 844, backend local encaminhado pelo teste, sem servidor Realtime. Fluxo pela interface de uma conta e segunda conta pela API. Confirmados autenticação, amizade, pular configuração sem repetição, convite de dupla, toque e aviso, criação e convite de grupo, silêncio de chat, abertura de evento pelo aviso, resposta, mensagem coletiva e recarga, prévia e publicação aos amigos. Com service worker ativo, confirmadas reabertura offline, alteração de preferências, recarga do Social com parâmetros e retomada online.
- Agentes efetivos desta retomada trabalharam em moderação, rascunhos e links, com recuperação após reinício do executor. qa58 fez revisão independente. Foram corrigidas as três falhas apontadas. A orquestração integrou a sessão, o recorde de dupla, o orçamento de mídia, as denúncias diretas, as proteções e a homologação. Não houve auditoria integral de segurança.
- Web Push não implementado. Faltam infraestrutura segura de inscrição e revogação, assinatura no servidor e entrega em segundo plano. Lembrete de ofensiva só na tela inicial aberta. Acessos por aviso de chat e publicação de grupo abrem a seção sem rolar até a mensagem. Rascunhos em memória não sobrevivem ao fechamento. Grupos com bloqueio em comum restringem ambos. O proprietário restrito pode excluir o grupo, mas a transferência depende de acesso restabelecido. A operação da moderação ocorre no banco.

## Condições para publicação

O conector negou a consulta no projeto ujjanxahcznhbwvvwcgx e apresentou outro projeto. Nunca aplicar migrações nele. É necessário acesso administrativo ao projeto correto, validar o catálogo, backup e políticas, confirmar cotas gratuitas, testar as adições em ambiente autorizado e verificar Realtime, recuperação e OAuth. A ausência anterior de SMTP externo continua sem confirmação de resolução. O responsável deve revisar privacidade, termos, retenção e fluxo de atendimento e validar dispositivos reais. Somente após homologação revisar versão final, CI, integração e implantação, conferir release.json, Worker, service worker, rotas e acesso autenticado em produção. Sem avanço de versão posterior.

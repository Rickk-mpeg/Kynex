# Matriz de execução 0.6A

Estado inicial: **a auditar**, não significa ausência de implementação. Classificações: existente confirmado, parcial, ausente, defeituoso, bloqueado externo; execução: não iniciado, em andamento, implementado, testado, publicado, homologado. Anotar arquivo/linha, teste, SHA e resultado; não usar um único status para todas as etapas.

| ID | Requisito | Módulo | Diagnóstico | Execução/evidência |
|---|---|---|---|---|
| R01 | Landing page pública do KYNEX | 03 | Ausente na base; página institucional criada | Implementado/testado local: /apresentacao/; raiz PWA preservada |
| R02 | Política de privacidade completa e adequada à LGPD | 04 | Parcial: minuta ampliada, inventário de tratamento e direitos | Implementado/testado em desenvolvimento; controlador, bases, retenção, menores e revisão jurídica pendentes |
| R03 | Revisão dos termos de uso | 04 | Parcial: minuta revista, acesso, convivência, moderação e direitos | Implementado/testado em desenvolvimento; revisão jurídica obrigatória e gate final |
| R04 | Finalização da verificação de branding do Google | 03 | Parcial externo: metatag em produção; estado OAuth não confirmado | Tag preservada e checklist GOOGLE_BRANDING.md; aprovação/console pendentes |
| R05 | Sitemap e robots.txt | 03 | Ausente na base; sitemap e robots criados | Testado local: só 5 rotas públicas; app shell noindex; publicação pendente |
| R06 | SEO e prévia de links compartilhados | 03 | Parcial na base; canonical, descrições e Open Graph adicionados | Testado local: build e Lighthouse; preview externo pendente |
| R07 | Página pública de suporte e contato | 03 | Ausente na base; suporte público criado | Testado local: /suporte/, contato existente e instruções sem expor dados |
| R08 | Página de status dos serviços | 03 | Ausente na base; página de status criada | Testado local: /status/, resposta real ou não verificada; demais serviços desconhecidos |
| R09 | Validar login Google em produção | 05 | Parcial existente: PKCE Google e metatag; validação real externa | AUTH_REVIEW.md; teste real pendente |
| R10 | Validar recuperação de senha | 05 | Implementado e testado com correio local | CI 52538774689, PKCE, troca de senha e novo login. Falta SMTP externo. |
| R11 | Sincronização de perfil entre dispositivos | 05 | Parcial, atualização de perfil pelo mesmo UUID em duas sessões | CI 52538774689, atualização do nome. Faltam avatar e aparelhos reais. |
| R12 | Alteração de e-mail e senha | 05 | Implementado no PR, senha e troca de e-mail por senha isolada e confirmação dupla | CI 52538774689, mesmo UUID após ambas as confirmações. Homologação externa pendente. |
| R13 | Gerenciamento de dispositivos conectados | 05 | Consulta das sessões próprias, revogação das demais | session_summary SQL local; GoTrue e revogação individual pendentes |
| R14 | Exportação dos dados pessoais | 05 | Parcial, exportação protegida por titular em PostgREST e testes SQL de Community | CI 52538774689 e PGlite 44/44. Volume e revisão documental pendentes. |
| R15 | Exclusão definitiva da conta | 05 | Parcial, exclusão, revogação, cascatas e desvinculação local testadas | CI 52538774689, test-account-removal.sql e cloud.test.mjs. Retenção e mídias em outros aparelhos pendentes. |
| R16 | Preferências de privacidade da conta | 05 | Parcial: atalhos de privacidade da conta no perfil e controles já existentes | Implementado; teste Auth e controles adicionais nos módulos 06/11 |
| R17 | Correção de bugs restantes da 0.5.8 | 06 | Reconexão e identidade do inbox | Testes SQL; Realtime real pendente |
| R18 | Validar mensagens e envio de fotos | 06 | Texto e foto direto/grupo existentes | test-profile-inbox e test-community-content; aparelhos pendentes |
| R19 | Indicador de mensagem lida | 06 | Leitura opcional por amizade, chat direto | test-direct-chat; grupo e Realtime real pendentes |
| R20 | Indicador de usuário digitando | 06 | Digitação opt-in, TTL 6s, chat direto | test-direct-chat; grupo e Realtime real pendentes |
| R21 | Respostas a mensagens específicas | 06 | Respostas diretas e grupos | test-direct-chat, test-group-replies |
| R22 | Silenciar conversas e grupos | 06 | Mute independente direto e grupo | test-direct-chat, test-community-content |
| R23 | Validação das permissões dos grupos | 06 | Papéis e acesso grupos | test-community-groups/content/blocks |
| R24 | Compartilhamento de fichas entre amigos | 06 | Cópia canônica, amizade e prévia | test-shared-ficha, sharedFicha.test; UI real pendente |
| R25 | Compartilhamento opcional de conquistas | 06 | Conquista diária voluntária existente | opt-out Social preservado; QA externo pendente |
| R26 | Controle de visibilidade do perfil | 06 | Descoberta privada, convite explícito | test-shield/social/blocks |
| R27 | Bloqueio e denúncia de usuários | 06 | Bloqueio persistente, denúncia | test-community-blocks/review; operador pendente |
| R28 | Validação das ofensivas individuais | 07 | Motor e reparo existentes | streakRepair, journey, streakCalendar |
| R29 | Validação das ofensivas compartilhadas | 07 | Motor dupla existente | duos/test-community-streak; multiaparelho pendente |
| R30 | Correção das animações e telas de ofensiva | 07 | Movimento reduzido, opt-out | gamification.test, Jest |
| R31 | Histórico de ofensivas | 07 | Histórico preservado | streakCalendar, streakRepair |
| R32 | Calendário de ofensivas | 07 | Calendário preservado | streakCalendar |
| R33 | Configuração de lembretes opcionais | 07 | Lembrete opt-in, silêncio e descanso | reminderDue/preferences; apenas tela aberta |
| R34 | Proteção dos dias de descanso | 07 | Dias protegidos | streakCalendar, release, Playwright |
| R35 | Controle de notificações de amigos | 07 | Categorias e preferências | preferences; confirmação externa pendente |
| R36 | Opção de desativar a gamificação | 07 | Opt-out persistente, histórico preservado | gamification, calendar/backup |
| R37 | Correção de bugs no registro de treinos | 08 | Callback confere exercício e sessão | strength e release tests |
| R38 | Duplicação de fichas | 08 | Duplicação UUID independente | strength.test |
| R39 | Reordenação de exercícios | 08 | Reordenação existente | Editor, regressões gerais |
| R40 | Substituição de exercícios durante o treino | 08 | Substituição tradicional compatível | strength.test; método personalizado pendente |
| R41 | Notas pessoais por exercício | 08 | Nota privada por exercício | strength.test |
| R42 | Notas gerais por treino | 08 | Nota privada geral | strength.test, validação backup |
| R43 | Histórico de alterações nas fichas | 08 | Histórico de revisões por titular | strength.test |
| R44 | Melhoria da busca de exercícios | 08 | Busca normalizada e aliases | strength.test |
| R45 | Expansão da biblioteca de exercícios | 09 | 43 → 53 IDs, 52 selecionáveis | strength/personal/recovery; novos manuais |
| R46 | Inclusão de uma mídia por exercício | 09 | Parcial: 14 GIFs, 39 mapas anatômicos | WORKOUT_LIBRARY_REVIEW; falta mídia de movimento específica |
| R47 | Importação e exportação de fichas | 08 | JSON versionado e prévia | strength/templateTransfer; aparelhos pendentes |
| R48 | Validação offline-first | 10 | SQLite/IndexedDB e offline | cloud, web, Playwright |
| R49 | Prevenção de duplicação de registros | 10 | Fila idempotente | cloud, legacyRecovery, test-cloud |
| R50 | Prevenção de perda de dados | 10 | Conflitos e rollback | cloud, web, legacyRecovery |
| R51 | Indicador de status da sincronização | 10 | Indicador DataTools existente | status, fila, última conclusão; teste real pendente |
| R52 | Sincronização manual | 10 | Sync manual existente | DataTools/cloud; teste real pendente |
| R53 | Backup e restauração de dados | 10 | Backup versionado e aditivo | legacyRecovery/cloud, validação notas |
| R54 | Melhoria da atualização automática da PWA | 10 | SW aguarda fechar janelas | web.test, check-release |
| R55 | Aviso de nova versão disponível | 10 | Aviso atualização existente | web.test; dispositivo real pendente |
| R56 | Otimização do armazenamento de imagens | 10 | Coleta segura, mídia privada e fallback leve | release.test, test-community-budget |
| R57 | Auditoria das permissões do Supabase | 10 | RLS/RPC local, schema hospedado divergente | SQL local; reconciliação obrigatória |
| R58 | Validação dos limites dos serviços gratuitos | 10 | Parcial: Supabase Free e cotas reais verificadas | DB 28/500 MB, egress 0.002/5 GB, MAU 7/50000, Storage 0/1 GB, Realtime 0/200 e 0/2M; Cloudflare/GitHub pendentes |
| R59 | Central de configurações organizada | 11 | Central de configurações | Rota protegida e Playwright offline |
| R60 | Controle individual de notificações | 11 | Categorias e quiet hours | preferences e StreakSetup |
| R61 | Central de ajuda | 11 | Ajuda e página pública | Configurações e /suporte/ |
| R62 | Envio de feedback | 11 | Feedback voluntário por e-mail e formulário opcional | test-support; envio real pendente |
| R63 | Envio de relatório de bugs | 11 | Bug por e-mail/formulário, diagnóstico opt-in | test-support; flag off por padrão |
| R64 | Changelog dentro do aplicativo | 11 | Changelog no app e arquivo | CHANGELOG.md |
| R65 | Identificação da versão e build | 11 | Versão e build reais | check-release, configurações |
| R66 | Painel administrativo básico | 11 | Painel fila de denúncias e chamados, sem conversas privadas | test-support; operador não provisionado, retenção a revisar |
| R67 | Feature flags para ativar funcionalidades gradualmente | 11 | Flag auditada de formulário, padrão seguro | test-support; produção pendente |
| R68 | Separação da interface e da lógica de negócio | 01 | Parcial: regras em repositórios e módulos puros; telas ainda possuem orquestração | Auditoria 01 (585ea36); manter refatoração incremental |
| R69 | Inventário de telas e componentes | 01 | Existente confirmado: inventário de telas e TSX | Documentado em ARCHITECTURE.md / 585ea36 |
| R70 | Centralização dos tokens de design | 01 | Parcial: tokens compartilhados de layout e kit | 585ea36; typecheck aprovado; migração integral de design é 0.6 oficial |
| R71 | Padronização da estrutura de componentes | 01 | Parcial: kit e componentes comuns; ainda há medidas locais | 585ea36; sem redesign |
| R72 | Mapeamento dos fluxos de navegação | 01 | Existente confirmado: pilha, tabs, fluxos e rotas | ARCHITECTURE.md / 585ea36; smoke rotas no 02 |
| R73 | Remoção segura de código obsoleto | 01 | Existente confirmado: atalho obsoleto removido, scripts ativos mantidos | Preparação ffc41b33; limpeza incremental sem apagar código vivo |
| R74 | Documentação da arquitetura | 01 | Existente confirmado: arquitetura, limites e inventário | ARCHITECTURE.md / 585ea36 |
| R75 | Atualização do roadmap | 01 | Existente confirmado: roadmap 0.6A e 0.6 separados | docs/ROADMAP.md / 585ea36 |
| R76 | Testes de regressão essenciais | 02 | Parcial: Node/Jest/PGlite + Playwright + Lighthouse CI | Base 02 testada local e CI 52462779018/52462778895 verdes; Auth/Social real, nova build SW e dispositivos pendentes |
| R77 | Publicação estável da 0.5.9 (renomeada 0.6A) | 12 | Bloqueado: sem publicação | Schema divergente, revisão legal e homologação externa |

## Sequência
| ID | Missão | Modelo sugerido | Dependências | Responsabilidade |
|---|---|---|---|---|
| 01 | [Auditoria e arquitetura](prompts/01-audit.md) | 6.3 Astra High | — | R68, R69, R70, R71, R72, R73, R74, R75 |
| 02 | [QA automatizado](prompts/02-qa.md) | 6.2 Sol High | 01 | R76 |
| 03 | [Landing, SEO e Google](prompts/03-institutional.md) | 6.2 Sol Medium | 01,02 | R01, R04, R05, R06, R07, R08 |
| 04 | [LGPD, termos e privacidade](prompts/04-privacy.md) | 6.2 Sol High | 01,03 | R02, R03 |
| 05 | [Autenticação e contas](prompts/05-identity.md) | 6.3 Astra High | 01,02,04 | R09, R10, R11, R12, R13, R14, R15, R16 |
| 06 | [Social, mensagens e grupos](prompts/06-social.md) | 6.3 Astra High | 02,05; contrato de fichas com 08 | R17, R18, R19, R20, R21, R22, R23, R24, R25, R26, R27 |
| 07 | [Ofensivas e gamificação](prompts/07-streaks.md) | 6.2 Sol High | 02,05,06 | R28, R29, R30, R31, R32, R33, R34, R35, R36 |
| 08 | [Musculação e fichas](prompts/08-workout.md) | 6.2 Sol Medium | 02,05 | R37, R38, R39, R40, R41, R42, R43, R44, R47 |
| 09 | [Biblioteca de exercícios e mídias](prompts/09-library.md) | 6.2 Sol Medium | 01,08 | R45, R46 |
| 10 | [Sincronização, backup e PWA](prompts/10-sync-pwa.md) | 6.3 Astra High | 02,05,08 | R48, R49, R50, R51, R52, R53, R54, R55, R56, R57, R58 |
| 11 | [Administração, suporte e flags](prompts/11-management.md) | 6.2 Sol High | 05,06,10 | R59, R60, R61, R62, R63, R64, R65, R66, R67 |
| 12 | [Auditoria final e publicação](prompts/12-release.md) | 6.3 Astra High | 01–11 | R77 |

O módulo 01 audita todos os IDs; 02 instala a base de QA e todos os módulos acrescentam regressão; 08 pode anteceder 06 para liberar contrato de fichas; 12 revalida tudo. Módulos são checkpoints, não releases públicos.

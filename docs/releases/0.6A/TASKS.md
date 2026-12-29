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
| R13 | Gerenciamento de dispositivos conectados | 05 | Parcial, encerramento das demais sessões validado em GoTrue | CI 52538774689. Sem lista ou revogação individual. |
| R14 | Exportação dos dados pessoais | 05 | Parcial, exportação protegida por titular em PostgREST e testes SQL de Community | CI 52538774689 e PGlite 44/44. Volume e revisão documental pendentes. |
| R15 | Exclusão definitiva da conta | 05 | Parcial, exclusão, revogação, cascatas e desvinculação local testadas | CI 52538774689, test-account-removal.sql e cloud.test.mjs. Retenção e mídias em outros aparelhos pendentes. |
| R16 | Preferências de privacidade da conta | 05 | Parcial: atalhos de privacidade da conta no perfil e controles já existentes | Implementado; teste Auth e controles adicionais nos módulos 06/11 |
| R17 | Correção de bugs restantes da 0.5.8 | 06 | A auditar | — |
| R18 | Validar mensagens e envio de fotos | 06 | Validação parcial da base Community com contas sintéticas | CI 52538774689, texto direto, foto de grupo, repetição e acesso após saída. Faltam foto direta, interface e reconexão no módulo 06. |
| R19 | Indicador de mensagem lida | 06 | A auditar | — |
| R20 | Indicador de usuário digitando | 06 | A auditar | — |
| R21 | Respostas a mensagens específicas | 06 | A auditar | — |
| R22 | Silenciar conversas e grupos | 06 | A auditar | — |
| R23 | Validação das permissões dos grupos | 06 | Validação parcial de acesso de grupo com duas contas sintéticas | CI 52538774689 bloqueou leitura antes de entrar e depois de sair. Matriz completa de papéis no módulo 06. |
| R24 | Compartilhamento de fichas entre amigos | 06 | A auditar | — |
| R25 | Compartilhamento opcional de conquistas | 06 | A auditar | — |
| R26 | Controle de visibilidade do perfil | 06 | A auditar | — |
| R27 | Bloqueio e denúncia de usuários | 06 | A auditar | — |
| R28 | Validação das ofensivas individuais | 07 | A auditar | — |
| R29 | Validação das ofensivas compartilhadas | 07 | A auditar | — |
| R30 | Correção das animações e telas de ofensiva | 07 | A auditar | — |
| R31 | Histórico de ofensivas | 07 | A auditar | — |
| R32 | Calendário de ofensivas | 07 | A auditar | — |
| R33 | Configuração de lembretes opcionais | 07 | A auditar | — |
| R34 | Proteção dos dias de descanso | 07 | A auditar | — |
| R35 | Controle de notificações de amigos | 07 | A auditar | — |
| R36 | Opção de desativar a gamificação | 07 | A auditar | — |
| R37 | Correção de bugs no registro de treinos | 08 | A auditar | — |
| R38 | Duplicação de fichas | 08 | A auditar | — |
| R39 | Reordenação de exercícios | 08 | A auditar | — |
| R40 | Substituição de exercícios durante o treino | 08 | A auditar | — |
| R41 | Notas pessoais por exercício | 08 | A auditar | — |
| R42 | Notas gerais por treino | 08 | A auditar | — |
| R43 | Histórico de alterações nas fichas | 08 | A auditar | — |
| R44 | Melhoria da busca de exercícios | 08 | A auditar | — |
| R45 | Expansão da biblioteca de exercícios | 09 | A auditar | — |
| R46 | Inclusão de uma mídia por exercício | 09 | A auditar | — |
| R47 | Importação e exportação de fichas | 08 | A auditar | — |
| R48 | Validação offline-first | 10 | A auditar | — |
| R49 | Prevenção de duplicação de registros | 10 | A auditar | — |
| R50 | Prevenção de perda de dados | 10 | A auditar | — |
| R51 | Indicador de status da sincronização | 10 | A auditar | — |
| R52 | Sincronização manual | 10 | A auditar | — |
| R53 | Backup e restauração de dados | 10 | A auditar | — |
| R54 | Melhoria da atualização automática da PWA | 10 | A auditar | — |
| R55 | Aviso de nova versão disponível | 10 | A auditar | — |
| R56 | Otimização do armazenamento de imagens | 10 | A auditar | — |
| R57 | Auditoria das permissões do Supabase | 10 | A auditar | — |
| R58 | Validação dos limites dos serviços gratuitos | 10 | A auditar | — |
| R59 | Central de configurações organizada | 11 | A auditar | — |
| R60 | Controle individual de notificações | 11 | A auditar | — |
| R61 | Central de ajuda | 11 | A auditar | — |
| R62 | Envio de feedback | 11 | A auditar | — |
| R63 | Envio de relatório de bugs | 11 | A auditar | — |
| R64 | Changelog dentro do aplicativo | 11 | A auditar | — |
| R65 | Identificação da versão e build | 11 | A auditar | — |
| R66 | Painel administrativo básico | 11 | A auditar | — |
| R67 | Feature flags para ativar funcionalidades gradualmente | 11 | A auditar | — |
| R68 | Separação da interface e da lógica de negócio | 01 | Parcial: regras em repositórios e módulos puros; telas ainda possuem orquestração | Auditoria 01 (585ea36); manter refatoração incremental |
| R69 | Inventário de telas e componentes | 01 | Existente confirmado: inventário de telas e TSX | Documentado em ARCHITECTURE.md / 585ea36 |
| R70 | Centralização dos tokens de design | 01 | Parcial: tokens compartilhados de layout e kit | 585ea36; typecheck aprovado; migração integral de design é 0.6 oficial |
| R71 | Padronização da estrutura de componentes | 01 | Parcial: kit e componentes comuns; ainda há medidas locais | 585ea36; sem redesign |
| R72 | Mapeamento dos fluxos de navegação | 01 | Existente confirmado: pilha, tabs, fluxos e rotas | ARCHITECTURE.md / 585ea36; smoke rotas no 02 |
| R73 | Remoção segura de código obsoleto | 01 | Existente confirmado: atalho obsoleto removido, scripts ativos mantidos | Preparação ffc41b33; limpeza incremental sem apagar código vivo |
| R74 | Documentação da arquitetura | 01 | Existente confirmado: arquitetura, limites e inventário | ARCHITECTURE.md / 585ea36 |
| R75 | Atualização do roadmap | 01 | Existente confirmado: roadmap 0.6A e 0.6 separados | docs/ROADMAP.md / 585ea36 |
| R76 | Testes de regressão essenciais | 02 | Parcial: Node/Jest/PGlite + Playwright + Lighthouse CI | Base 02 testada local e CI 52462779018/52462778895 verdes; Auth/Social real, nova build SW e dispositivos pendentes |
| R77 | Publicação estável da 0.5.9 (renomeada 0.6A) | 12 | A auditar | — |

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

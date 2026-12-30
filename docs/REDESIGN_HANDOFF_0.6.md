# Handoff 0.6B — Redesign

A candidata 0.6A é 0.6.0-alpha.1 no PR #18. Pesquisa visual pode começar; publicação e redesign permanecem etapas separadas. Veja o [inventário](releases/0.6A/ARCHITECTURE.md) e a [matriz](releases/0.6A/TASKS.md).

| Fluxo | Contratos a preservar |
|---|---|
| Conta e recuperação | app/conta, features/session, data/remote, AccountTools. PKCE, titular e confirmações |
| Início, ofensivas, avisos | journey/useJourney, StreakSetup, calendário, progressao, ofensiva-amigos. Descanso, opt-out, movimento reduzido |
| Atividades e fichas | strength/Editor, Session, History, Library, TemplateTransfer. Séries, notas, timer, revisões, sessão ativa |
| Agenda e Personal | Datas locais, planos existentes e dias protegidos |
| Social, grupos e chat | social.web, Groups, GroupStream, ShareFicha. Amizade, consentimento, bloqueio, respostas |
| Perfil e configurações | perfil, configuracoes, AccountTools, DataTools. Backup, sync, privacidade, ajuda, flags |
| Páginas públicas | apresentacao, privacidade, termos, suporte, status. URLs, SEO e metatag Google |

- Preservar Expo Router, SQLite, Supabase, identidade única, dados e estados. Tokens em ui/tokens.ts, colors.ts, layout.ts e kit.tsx.
- Prototipar a identidade visual com estados vazio, carregando, offline, erro, confirmação, edição e ação concluída. Aprovar protótipos antes de alterar telas.
- Validar temas claro/escuro, 320 px a desktop, foco, leitores de tela, texto ampliado, movimento reduzido e alvos de toque.
- Reexecutar Playwright, Lighthouse, Node/Jest, SQL e Auth em ambiente descartável. Não expor informações privadas nas capturas.
- A 0.6B não inicia novas funcionalidades nem altera regras de exercício, descanso ou pressão por recompensas. Acompanhar os bloqueios externos antes de considerar a Foundation Lock publicada.

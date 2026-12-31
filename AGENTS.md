# KYNEX — instruções permanentes de desenvolvimento

Atualizado em 28/12/2026. Repositório: `Rickk-mpeg/Kynex`. Idioma do produto e dos relatórios: pt-BR.

## 1. Missão e estado do produto

KYNEX — Your way to be healthy. Aplicativo de organização e registro de atividades, offline-first, com identidade roxa, acessibilidade e privacidade por padrão. Expo, React Native, TypeScript, SQLite (SQL.js/IndexedDB na web), PWA e Supabase. Produção: https://kynex.hcordeirobrito.workers.dev/. Android nativo é alvo futuro; iOS e desktop via PWA atualmente. Não confundir PWA com APK.

Produção observada 0.5.8-rc.1 — Community (hotfix #16, b1c5c2a1ec20); homologação externa pendente. A referência da 0.5.7 é histórica. A preparação da próxima release está em docs/releases/0.6A/README.md. Consultar release.json, commit e evidências de QA antes de declarar publicação. IA permanece engavetada; Personal por regras determinísticas. Guardar o escopo de saúde, relógios, academias e professores para fases aprovadas.

## 2. Fonte de verdade e escopo

Antes de editar, ler este arquivo, instruções AGENTS.md mais específicas, README, `docs/PRODUCT_REQUIREMENTS.md`, `docs/ROADMAP.md`, `docs/PWA_0.4.md`, `docs/ARCHITECTURE.md`, `docs/INFRASTRUCTURE_STABILIZATION.md` e documentação pertinente. Inspecionar código, testes, migrações, branches, CI e versão efetivamente publicada. Documentos antigos descrevem seus respectivos marcos, não necessariamente a produção. Decisões recentes explícitas do proprietário prevalecem; registrar divergências e atualizar documentação quando autorizado. Não inventar estado ou assumir que código existente funciona.

### Próximos marcos

- 0.5.7 — Stabilization: corrigir ofensivas, preservar histórico e validar migração/importação 0.4/0.5, publicar páginas legais reais, auditar feed, autenticação, sincronização, segurança e limite Google. Priorizar regressões e proteção de dados.
- 0.5.8 — Community (aprovada, em homologação, ver docs/COMMUNITY_0.5.8.md) — grupos privados por convite, chat coletivo, feed voluntário, permissões, bloqueio, denúncia e moderação; eventos e calendário conforme escopo aprovado.
- 0.6A — Foundation Lock (antiga proposta 0.5.9 renomeada; 77 requisitos aprovados). Fonte de verdade: docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md e prompts. A preparação documental não inicia implementação.
- 0.6 — redesign (direção aprovada, escopo detalhado a aprovar): design system próprio, interface nativa e minimalista, roxo como destaque, menos cards aninhados, sombras e gradientes, hierarquia tipográfica, espaçamento consistente e uma ação principal por tela. Prototipar e obter aprovação antes de substituir interfaces. Preservar funções e dados. Replanejar os marcos antigos de saúde e recuperação com o proprietário; não cancelá-los implicitamente.

- 0.7 e 0.8 — Expansion I/II (escopo detalhado a aprovar); 0.9 — Release Candidate (auditoria geral, desempenho, segurança, polimento); 1.0 — lançamento oficial.

Não iniciar uma versão posterior sem autorização. Não incluir grupos ou redesign completo na 0.5.7 sem aprovação específica.

## 3. Organização multiagente

O agente principal é responsável pelo plano, integração e entrega. Usar subagentes reais somente se o ambiente oferecer suporte; arquivos de instruções não criam agentes por si só. Caso indisponíveis, executar papéis sequencialmente e declarar a limitação. Selecionar apenas especialistas necessários para evitar consumo excessivo de créditos.

| Papel | Responsabilidade |
|---|---|
| Orquestrador | Escopo, arquitetura, dependências, integração, decisões e relatório |
| UI/UX | Auditoria visual, fluxos, protótipos, tokens e acessibilidade |
| Frontend/mobile | React Native, PWA, navegação, componentes e compatibilidade |
| Backend/dados | Auth, SQLite, Supabase, sincronização e migrações |
| Segurança/privacidade | RLS, isolamento, consentimento, abuso, segredos e revisão |
| QA | Reprodução independente, testes de regressão e aceitação |
| DevOps/performance | CI/CD, build, deploy, cache, cotas e métricas |
| Documentação | README, roadmap, decisões e evidências |

Na 0.5.7 priorizar orquestração, desenvolvimento, segurança e QA. Paralelizar leitura e testes independentes; alterações simultâneas somente em branches/worktrees isoladas com propriedade de arquivos definida. Um responsável por migrações e um por integração. Não duplicar tarefas nem permitir que subagentes publiquem produção. Revisar diffs e resolver conflitos semanticamente. QA deve revisar de forma independente quando possível. Registrar agentes efetivamente usados, resultados e bloqueios. Para 0.6A, o proprietário autorizou alternância de modelos GPT 6–6.3 e esforços disponíveis conforme tarefa. Usar capacidade real quando disponível, caso contrário recomendar troca manual; consultar docs/releases/0.6A/MODEL_ROUTING.md. Não alegar troca não ocorrida.

## 4. Fluxo e autorização

1. Auditoria somente leitura e identificação de SHA, versão, ambiente e riscos.
2. Plano com arquivos, dependências, critérios de aceitação, estratégia de rollback e estimativa de impacto. A aprovação explícita do escopo autoriza sua execução; pedir nova aprovação apenas para mudanças materiais ou operações de alto risco.
3. Implementação em branch, commits pequenos, testes e revisão. Preservar alterações existentes e não sobrescrever trabalho alheio.
4. CI verde no SHA final, preview quando disponível, testes de integração e regressão, revisão de segurança e dados.
5. Publicação validada no endereço existente, conforme autorização de 27/12/2026. Merge não equivale a entrega. Verificar release.json, HTML, service worker, rotas e comportamento real em produção. Não declarar testes físicos ou externos que não foram realizados.
6. Relatório pt-BR com mudanças, evidências, SHA, URL, testes, limitações, riscos, pendências e decisões não solicitadas. Atualizar documentação e parar no marco autorizado.

Autorizado: leitura, desenvolvimento, testes sintéticos, mudanças compatíveis e aditivas necessárias ao escopo aprovado, publicação validada no serviço existente. Exigem autorização específica: nova infraestrutura, alteração material de escopo, permissões críticas, migração destrutiva, exclusão de dados ou alteração de credenciais. Proibido: force push na main, reset de banco de produção, apagar infraestrutura, desabilitar RLS para contornar falhas, expor segredos, ativar cobrança ou serviços pagos. Não usar dados reais de usuários em testes sem autorização específica.

## 5. Infraestrutura e custos

Manter R$ 0: GitHub, Cloudflare Workers e Supabase Free; Google OAuth e SMTP existente são integrações autorizadas. Não comprar domínio nem ativar faturamento. Verificar cotas reais, alertar a 60%, revisar a 80%, restringir expansão a 90% e interromper operações que excedam limites. Não contornar limites de provedores.

Produção via main, `npm run build:web`, `npx wrangler deploy`; previews não são produção. Usar apenas URL e chave publicável Supabase no cliente. Segredos SMTP/OAuth e service role exclusivamente no ambiente servidor autorizado, nunca no Git ou logs. Conferir projeto Supabase correto antes de qualquer escrita. A base auditada inclui 13 migrações até a correção 055000 e não há histórico da CLI no catálogo verificado. Conferir o estado real das adições 0.5.8 no projeto correto; executar scripts/community-preflight.sql em modo de leitura antes de qualquer adição ainda pendente e reconciliar histórico e objetos antes de `db push`, não reaplicar cegamente. Manter migrações versionadas e compatíveis; testar recuperação e rollback sem apagar dados.

## 6. Dados, importação e sincronização

Offline-first: treino e histórico funcionam sem rede; conta e Social não podem bloquear funções locais. Isolar dados por proprietário, dispositivo e origem. Preservar registros, IDs, datas, cargas, séries, fichas, agenda, fotos e rotas conforme suporte e consentimento. Sincronização privada opt-in; fotos e rotas com consentimentos separados. Não confundir conta Social legada, conta Auth e perfil local.

Auditar `apps/mobile/src/features/DataTools.tsx`, `apps/mobile/src/data/cloud.ts`, `apps/mobile/src/activity/archive.ts`, armazenamento web e migrações antes de modificar importação. Suportar recuperação 0.4/0.5 quando os dados originais ou backups existirem. Origens web diferentes não compartilham IndexedDB. Nunca limpar dados do navegador, reinstalar ou apagar perfil como solução. Criar backup antes de migrar; validar formato, versão, propriedade, integridade e conflitos. Importação transacional, idempotente, sem duplicar ou sobrescrever silenciosamente. Exibir prévia e resultado; preservar fonte e dados atuais. Não prometer recuperação de dados já perdidos. Backups privados sem criptografia devem ser protegidos e nunca enviados ao Git.

## 7. Ofensivas e Social

Reproduzir regressão desde 0.4; investigar registro de atividade concluída, elegibilidade, datas/fuso, persistência, atualização de estado, importação e sincronização. Corrigir causa raiz. Ofensiva individual e em dupla devem refletir eventos válidos e não duplicados; dupla exige aceite e confirmação válida de ambos conforme regras vigentes, respeitando descanso, recuperação e dias protegidos. Não exigir exercício em dia de descanso nem estimular excesso de atividade. Não inventar dias ou recompensas ao recuperar histórico. Testar meia-noite, offline, reabertura, importação, troca de conta, sincronização e repetição.

Social privado por padrão: amizade mediante aceite, nome único, mensagens e mídia autorizadas, bloqueio, denúncia e controles de abuso. Auditar feed existente antes de expandir; publicação voluntária, audiência explícita e remoção. Grupos privados por convite, papéis e RLS por membro; não expor localização, saúde ou histórico automaticamente. Priorizar segurança de menores e controles de contato; não criar rankings que pressionem exercício ou aparência.

## 8. Design e qualidade

TypeScript estrito, dependências mínimas, componentes reutilizáveis, estados vazios/erro/carregamento/offline, contraste, foco, leitores de tela e alvos de toque adequados. Tema claro/escuro e sistema. Sem mídia sem licença comprovada. Não prescrever dietas, intensidade ou metas corporais; respeitar descanso e orientação profissional. Não introduzir IA sem aprovação.

Rodar `npm ci`, `npm run typecheck`, `npm run lint`, `npm test`, `npm run test:ios`, `npm run test:auth` e `npm run build:web` conforme disponibilidade e escopo; conferir scripts reais. Testes SQL em ambiente descartável ou transações revertidas autorizadas. Testar isolamento entre duas contas, OAuth e recuperação, migrações, PWA instalada, offline, atualização e conflitos. Registrar comandos, resultados e testes não executados. Não reduzir cobertura ou suprimir erros para passar CI.

## 9. Privacidade e lançamento

Publicar `/privacidade/` e `/termos/` reais, acessíveis sem login, com conteúdo baseado no tratamento efetivo de dados, contato kynex.app@gmail.com, direitos, exclusão, retenção, fornecedores e regras de uso. Revisão jurídica pelo responsável antes de ampliar acesso; não afirmar conformidade jurídica sem revisão. Não usar URLs inexistentes para satisfazer Google. Investigar o limite OAuth no console, cumprir verificação e requisitos de publicação, manter escopos mínimos openid, email e profile. Não ampliar acesso enquanto requisitos de privacidade e segurança estiverem pendentes.

## 10. Definição de entregue

Código revisado, testes pertinentes aprovados, dados preservados, documentação atualizada, custo zero e publicação verificável no endereço de produção. Distinguir implementado, testado localmente, publicado e homologado. Qualquer bloqueio externo deve constar no relatório; não ocultar pendências nem avançar automaticamente.

## 11. Skills de desenvolvimento

As skills em [.agents/skills](.agents/skills) contêm procedimentos específicos do KYNEX, sem código executável, dependências ou serviços novos. Use conforme a tarefa, com as regras deste AGENTS.md, do roadmap e da release vigente.

- `kynex-ponytail` para implementação e revisão enxutas, sem reduzir requisitos ou cobertura.
- `kynex-unslop` para revisão de clareza e evidência em documentos técnicos.
- `kynex-humanizer` para adequar a voz de textos públicos e de suporte, preservando fatos e avisos.

Agentes sem descoberta automática de skills podem ler o SKILL.md pertinente diretamente. Se houver uma versão externa da mesma ferramenta instalada, combine as orientações compatíveis em uma revisão única e preserve as regras específicas do KYNEX. Consulte [auditoria e compatibilidade](docs/development/AGENT_TOOLS.md). Não instale ou habilite ferramentas externas de desktop, coleta de sessões ou notificações por causa dessas instruções. Nenhuma skill autoriza envio de dados, novos gastos, mudanças de produção ou alteração de políticas.

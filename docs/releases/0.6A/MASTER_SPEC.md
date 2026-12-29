# KYNEX 0.6A — Foundation Lock | especificação mestre aprovada

> A antiga proposta 0.5.9 foi renomeada para 0.6A por decisão do proprietário; não é uma segunda versão independente. A 0.6 oficial será Redesign, somente depois de fechar a 0.6A. Este documento é a fonte de verdade de escopo, não prova de implementação.

## Missão
Executar a consolidação e expansão aprovadas em 12 módulos, auditando, implementando, testando e publicando quando seguro. Repo Rickk-mpeg/Kynex; produção https://kynex.hcordeirobrito.workers.dev/; Supabase ujjanxahcznhbwvvwcgx; pt-BR, Expo/RN/TypeScript, SQLite/SQL.js/IndexedDB, PWA, Supabase e Cloudflare. Baseline observado 0.5.8-rc.1, b1c5c2a1ec20cec77579b6598ac66d450cb11fce. Nome público 0.6A; versão semver compatível sugerida 0.6.0-alpha.N, documentar mapeamento. Não alterar versão durante preparação.

## Regras obrigatórias
Leia AGENTS.md, README, docs/ROADMAP.md, docs/PRODUCT_REQUIREMENTS.md, docs/releases/0.6A/MASTER_SPEC.md, TASKS.md, CHECKPOINT.md, DECISIONS.md, ARCHITECTURE.md, QA_REPORT.md e MODEL_ROUTING.md antes de editar. Use a branch feature/foundation-lock-0.6a; confira SHA, diff e produção. Audite antes de implementar, reutilize o que está correto e teste a causa raiz. Preserve dados, identidade única, offline-first, descanso, privacidade, infraestrutura R$ 0 e aparência atual. Não avance para outro módulo ignorando dependências; registre bloqueios. Sem alterações de produção até 12, sem novas cobranças e sem redesign. Commits pequenos; não expor segredos ou usar contas pessoais em testes. Atualize a matriz, checkpoint, evidências de QA e decisões após cada incremento; registre próximo passo e modelo realmente utilizado.
Auditar projeto Supabase correto (catálogo, histórico, backups e cotas) antes de writes; não reaplicar migrações antigas sem reconciliação, reset, desligar RLS, remover testes, ignorar auditorias, force push ou publicar código inseguro. Só migrações aditivas, compatíveis e com rollback; preservar contas, amizades, grupos, mensagens, fotos, histórico, configurações, IDs, sessões/treinos ativos e dados locais. Sem IA, prescrição de dieta/treino, pressão por exercício ou exposição de menores. Não ativar cobrança, novos serviços sem aprovação, ou mudar escopos OAuth além de openid/email/profile. Limites: medir e alertar 60%, revisar 80%, restringir 90%, interromper se exceder. Aprovação do Google e revisão jurídica são externos; não alegar resultado sem evidência. Não começar 0.6 UI/UX, 0.7 ou 0.8 antes da autorização. Usar documentação histórica como evidência datada, não estado atual. Manter compatibilidade de origem, deep link, manifest e cache.

## 77 requisitos individuais
### Institucional
- R01: Landing page pública do KYNEX
- R02: Política de privacidade completa e adequada à LGPD
- R03: Revisão dos termos de uso
- R04: Finalização da verificação de branding do Google
- R05: Sitemap e robots.txt
- R06: SEO e prévia de links compartilhados
- R07: Página pública de suporte e contato
- R08: Página de status dos serviços

### Conta
- R09: Validar login Google em produção
- R10: Validar recuperação de senha
- R11: Sincronização de perfil entre dispositivos
- R12: Alteração de e-mail e senha
- R13: Gerenciamento de dispositivos conectados
- R14: Exportação dos dados pessoais
- R15: Exclusão definitiva da conta
- R16: Preferências de privacidade da conta

### Social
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

### Ofensivas
- R28: Validação das ofensivas individuais
- R29: Validação das ofensivas compartilhadas
- R30: Correção das animações e telas de ofensiva
- R31: Histórico de ofensivas
- R32: Calendário de ofensivas
- R33: Configuração de lembretes opcionais
- R34: Proteção dos dias de descanso
- R35: Controle de notificações de amigos
- R36: Opção de desativar a gamificação

### Musculação
- R37: Correção de bugs no registro de treinos
- R38: Duplicação de fichas
- R39: Reordenação de exercícios
- R40: Substituição de exercícios durante o treino
- R41: Notas pessoais por exercício
- R42: Notas gerais por treino
- R43: Histórico de alterações nas fichas
- R44: Melhoria da busca de exercícios
- R45: Expansão da biblioteca de exercícios
- R46: Inclusão de uma mídia por exercício
- R47: Importação e exportação de fichas

### Infraestrutura
- R48: Validação offline-first
- R49: Prevenção de duplicação de registros
- R50: Prevenção de perda de dados
- R51: Indicador de status da sincronização
- R52: Sincronização manual
- R53: Backup e restauração de dados
- R54: Melhoria da atualização automática da PWA
- R55: Aviso de nova versão disponível
- R56: Otimização do armazenamento de imagens
- R57: Auditoria das permissões do Supabase
- R58: Validação dos limites dos serviços gratuitos

### Suporte
- R59: Central de configurações organizada
- R60: Controle individual de notificações
- R61: Central de ajuda
- R62: Envio de feedback
- R63: Envio de relatório de bugs
- R64: Changelog dentro do aplicativo
- R65: Identificação da versão e build
- R66: Painel administrativo básico
- R67: Feature flags para ativar funcionalidades gradualmente

### Preparação 0.6
- R68: Separação da interface e da lógica de negócio
- R69: Inventário de telas e componentes
- R70: Centralização dos tokens de design
- R71: Padronização da estrutura de componentes
- R72: Mapeamento dos fluxos de navegação
- R73: Remoção segura de código obsoleto
- R74: Documentação da arquitetura
- R75: Atualização do roadmap
- R76: Testes de regressão essenciais
- R77: Publicação estável da 0.5.9 (renomeada 0.6A)

## Módulos e critérios de aceitação
| Módulo | Missão | Modelo sugerido | Dependências | IDs |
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

### 01 — Auditoria e arquitetura
Inventariar telas, rotas, tokens, componentes, lógica, repositórios, schema, RPC, migrações, CI, Cloudflare, Supabase correto, integrações e cotas; classificar todos os IDs com arquivo/linha e evidência. Reconciliar divergências históricas e produção, definir contratos, plano de dependências, arquivos e rollback. Separar lógica de UI somente quando necessário, sem redesign.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 02 — QA automatizado
Auditar QA existente; integrar Playwright real (Chromium desktop/mobile, isolamento, duas contas sintéticas, backend local descartável, service worker, offline/reconexão, treino, Social, revogação, atualização PWA), traces/screenshots sem dados privados, Lighthouse CI com baseline e orçamento, acessibilidade e SEO. Avaliar WebKit, Maestro para APK futuro e Storybook para redesign, documentar viabilidade sem instalar por esporte. Integrar smoke E2E no CI gratuito; testes extensos locais/manuais conforme cotas. Não confundir emulação e aparelho real.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 03 — Landing, SEO e Google
Landing sem login, identidade e slogan, explicação real, acesso/cadastro, links legais, suporte e status medido ou desconhecido. Coordenar política com 04. Preservar origem, deep links, callbacks OAuth, manifest e instalação PWA; não forçar reinstalação. Sitemap só páginas públicas, robots/noindex não substituem autorização, canonical e Open Graph. Preservar metatag, escopos mínimos; conferir Google Auth Platform e documentar submissão/aprovação externa sem fingir aprovação.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 04 — LGPD, termos e privacidade
Mapear tratamento efetivo de conta, Google, treinos, fotos, mídia, mensagens, grupos, local/cloud, consentimento, retenção, exclusão/exportação, fornecedores, menores e contato. Consultar fontes oficiais atuais; validar com responsável jurídico, não inventar entidade/prazo/base legal nem alegar conformidade. Páginas públicas, acessíveis, ligadas à landing; reavaliar após módulos de conta, Social e sync.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 05 — Autenticação e contas
UUID canônico, perfil local, PKCE e vínculo legado. Cadastro, recuperação, Google autorizado, sessão expirada, logout e troca de dispositivo/conta. E-mail/senha com reautenticação e confirmação; perfil/avatar sincronizados; sessões/dispositivos apenas se verificáveis/revogáveis; preferências privadas, exportação portável do próprio sujeito; exclusão explícita, retenção e mídia; testes descartáveis, sem contornar MFA/CAPTCHA.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 06 — Social, mensagens e grupos
Reproduzir bugs 0.5.8; texto/foto, ordenação, idempotência, Realtime/reconexão; leitura com privacidade, digitação efêmera rate-limited, respostas autorizadas, silenciamento independente, papéis/revogação. Fichas explícitas a amigos aceitos como cópia independente sem notas/histórico, coordenar contrato com 08. Conquistas opt-in sem pressão/rankings. Perfil privado, bloqueio persistente, denúncia, restrição a contato indesejado e segurança de menores; RLS/RPC autoritativos e testes de acesso negado.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 07 — Ofensivas e gamificação
Motor individual/dupla, fuso, meia-noite, offline, múltiplos dispositivos, idempotência, história/calendário, configuração inicial e celebração sem repetição, estado dos amigos. Preservar dias de descanso e contadores legítimos, sem inventar dias ou exigir exercício por XP. Lembretes/toques opcionais, consentidos, silenciáveis, com limites e movimento reduzido; desligar gamificação sem afetar treino ou dados.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 08 — Musculação e fichas
Auditar treino ativo, séries, cronômetro, recuperação e conclusão/SQLite. Duplicação, ordenação, substituição sem apagar séries, notas privadas, revisões, import/export versionado com prévia/validação de IDs e ownership. Definir contrato de ficha com 06 antes do compartilhamento. Busca pt-BR, aliases, equipamento e grupos com 09. Sem prescrições de dieta, intensidade ou metas físicas.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 09 — Biblioteca de exercícios e mídias
Inventariar catálogo e cobertura, pesquisar bases com redistribuição comprovada por item; manifesto fonte/autor/licença/atribuição/versão, nunca copiar mídia protegida. Normalizar nomes/aliases, deduplicar preservando IDs; uma mídia leve por exercício quando legalmente disponível, metadados locais/lazy load/cache limitado/fallback. Medir contagem, cobertura e peso antes/depois.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 10 — Sincronização, backup e PWA
Fila/ownership, retries, conflitos, timestamps e snapshots; status/manual sync com feedback. Backup versionado, prévia, restore transacional/idempotente e teste descartável. PWA detectar release, avisar/ativar sem recarregar treino; cache público, preservar instalação, offline e rollback. Otimizar mídia sem apagar referências; auditar RLS/storage/RPC/Realtime e cotas. Não reaplicar SQL histórico, projeto correto antes de escrita.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 11 — Administração, suporte e flags
Configurações sem redesign; controles de aviso, conta, privacidade, sync e backup. FAQ, feedback/bugs com prévia de diagnóstico optativo e redigido, changelog/versão/build reais. Admin autorizado no servidor, métricas agregadas, fila de feedback/bugs/denúncias/moderação, log de ações; sem acesso irrestrito a mensagens ou saúde. Flags auditadas, defaults offline seguros, rollout/kill switch, nunca substituir RLS.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

### 12 — Auditoria final e publicação
Revisar 77 IDs, regressão e integração, docs/REDESIGN_HANDOFF_0.6.md com telas, fluxos, estados, tokens, dependências e acessibilidade. Completar roadmap, requisitos, README, changelog, arquitetura; CI/E2E/SQL verde, cotas e rollback, migrações autorizadas e compatíveis. Publicar via main/Cloudflare só se seguro; conferir release.json, HTML/meta, rotas, PWA/cache e Auth autorizado. Bloqueio crítico impede publicação; Google, revisão jurídica, aparelhos reais e homologação devem ser explícitos. Não iniciar redesign.
Aceitação: cada ID atribuído deve ter evidência de implementação existente ou nova, cenário de teste positivo/negativo aplicável, resultado e limitação. Registrar matriz individual; não marcar concluído só por código escrito.

## QA e gates
Playwright + Lighthouse CI no módulo 02, avaliar Maestro e Storybook; manter TypeScript, lint, scanner de segredos, npm audit, Node/Jest Android+iOS, SQL em banco descartável, Auth local quando disponível, build:web/check-release. Cenários reais no navegador, offline, duas contas e RLS, dispositivos físicos quando disponíveis. Capturas só sintéticas. Antes de produção, verificar CI SHA final, migrações/rollback, cotas, revisão de segurança e condições legais; release.json, HTML, rotas, SW e Auth autorizado após deploy. Sem publicação se houver risco crítico. Não confundir merge, build, deploy e homologação. Registre as aprovações externas pendentes.

Metatag do Google a preservar no head: `<meta name="google-site-verification" content="436f1ga61i01shyNvUHcEwXgBCZH4eQz_rq4iJ7rZog" />`.

## Entrega e retomada
Registrar progresso em CHECKPOINT.md (e manter compatibilidade/link em docs/FOUNDATION_LOCK_0.6A.md), TASKS.md, QA_REPORT.md, DECISIONS.md, ARCHITECTURE.md. Cada checkpoint inclui SHA, branch, etapa, arquivos, migrações, testes, bloqueios externos, última prova, próximo passo/modelo e estado de produção. Se interrompido, commitar o que for seguro e não fingir saber saldo de créditos. No final, criar docs/REDESIGN_HANDOFF_0.6.md e changelog, relatar em pt-BR os 77 IDs, contagem e cobertura de mídias, alterações DB, cotas, commit/PR, testes e limites de homologação. Só iniciar redesign em tarefa separada.

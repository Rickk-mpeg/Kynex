# Checkpoint 0.6A

Estado atual: 0.6A em implementação na branch isolada; ver unidades abaixo. Histórico da preparação: Base main: b1c5c2a1ec20cec77579b6598ac66d450cb11fce. Produção consultada em 28/12/2026 (horário de Brasília): release.json 0.5.8-rc.1/b1c5c2a1ec20. PR de organização na branch chore/prepare-foundation-lock-0.6a; não publicar nem mesclar apenas para preparar documentação. Branch funcional futura: feature/foundation-lock-0.6a a partir do HEAD dessa branch de preparação, depois de confirmar a aprovação e main atual; integrar por merge/rebase seguro se main avançou. Evitar commits duplicados.

- Próximo: módulo 01, GPT-6.3 Astra High (Standard), ler MASTER_SPEC, TASKS, decisões e evidências. Confirmar o estado do banco, CI, preview e produção antes de alterar.
- 77 IDs em TASKS, todos a auditar. 12 módulos planejados; nenhum entregue. Não aplicar migrações ou modificar Auth agora.
- Base histórica: docs/COMMUNITY_0.5.8.md e COMMUNITY_QA_0.5.8.md; logs anteriores registram base local descartável, não homologação hospedada. Hotfix #16 publicado na base. CI anterior 52421981158 verde.
- Bloqueios conhecidos: estado real das adições Community no projeto Supabase correto não verificado nesta preparação, histórico da CLI precisa reconciliação; Google branding/ownership, recuperação e aparelho físico a confirmar. Revisão jurídica do responsável necessária. Não inferir aprovação, OAuth real ou migração aplicada.
- Preparação: documentação, índice, roadmap e limpeza do atalho histórico; nenhum código funcional/dependência/versão/migração alterado. Ver diff/HEAD para SHA e PR.

## Atualizar a cada etapa
Data, SHA/branch, modelo real, IDs diagnosticados e entregues, comandos/resultados, regressões, arquivos, migrações, decisões, riscos, PR, build/produção, bloqueios e ação exata de retomada. Não registrar credenciais. Se créditos acabarem, commit seguro e checkpoint antes de pausar.

## Execução autorizada em 28/12/2026
Branch feature/foundation-lock-0.6a a partir de ffc41b33323d, PR #17 sem conflito, CI 52427044751 verde. Mesmo main e release.json b1c5c2a1ec20. Orquestração L3, seletor principal e saldo indisponíveis. Delegações em cópias isoladas, integração central. Sem deploy. Cada entrada abaixo corresponde ao commit que a introduz.

- 01 · L3 integração e auditoria, 3 arquivos de UI, 5 docs. R68–75. Banco descartável e typecheck de base verdes. Próxima unidade 02 Sol High. · anterior ffc41b33323d. SHA desta unidade no histórico do arquivo.

## Execução 02 — 29/12/2026
- HEAD base 585ea36f4d21; Node 24.24.0; produção GET /release.json 0.5.8-rc.1 b1c5c2a1ec20. Clone exato obtido com CA do ambiente, sem ignorar TLS.
- L2/L3 QA: GPT-6.2 (modelo selecionado pelo ambiente, esforço/franquia sem telemetria); revisão independente por subagente real, sem troca simulada nem edição paralela.
- Base Playwright desktop/mobile, Lighthouse CI, pacote separado com lock, servidor local, workflow PR/manual, documentação e testes. R76 parcial: backend local não disponível (Docker/CLI ausentes), WebKit e dispositivos físicos, atualização entre duas builds e Auth/Social UI ainda pendentes. QA de base suficientemente verde para módulo 03 de arquivos públicos, não para liberar produção.
- Candidata continua 0.5.8-rc.1; nenhum dado, migration, Auth, Worker ou produção modificado. Ver QA_REPORT para comandos/medidas; CI remoto deve ser consultado no SHA do commit.
- Próximo: 03 Sol Medium (landing /apresentacao/, suporte, status transparente, SEO, sitemap e Google branding pendente de confirmação externa); manter a raiz PWA. Não iniciar redesenho.

## Execução 03 — 29/12/2026
- 02 commit remoto 5621bdfb8b22f088f839939a9857697dc956bbef, PR #18 (rascunho, base main). CI KYNEX browser QA 52462779018 e KYNEX web 52462778895 concluídos com sucesso.
- 03 L2/L3, mesmo modelo GPT-6.2 do ambiente, seletor/franquia não disponíveis. Landing /apresentacao/, suporte, status, SEO, sitemap/robots, navegação institucional e integração no cache público. Raiz e versão PWA preservadas. Playwright 8/8, Lighthouse cinco páginas dentro do orçamento, Node/Jest/typecheck/lint e build/check-release aprovados. Ver QA_REPORT.
- R04 depende do Google; GET da produção confirma tag e 0.5.8-rc.1 b1c5c2a1ec20, sem submissão ou aprovação inferidas. Ver GOOGLE_BRANDING.md.
- Nenhuma alteração de banco, provedor, credencial ou produção. Próximo 04 Sol High (revisão LGPD, termos e direitos; responsável humano deve validar antes da publicação).

## Execução 04 — 29/12/2026
- Commit 03 remoto 591221f8d61dd6565a88ec3c824473d8eaeaf2c6; CI web 52463474032 e browser QA 52463474029 verdes. PR #18 draft sem merge.
- 04 L3 GPT-6.2 ambiente, fontes oficiais ANPD/LGPD e mapa de tratamento do código em PRIVACY_REVIEW.md. Revisão da minuta de privacidade e termos, direitos, dados locais, consentimentos, retenção, fornecedores, proteção de menores e contato. Sem afirmar conformidade/identidade formal não confirmada. ECA Digital e proteção de menores devem ser avaliados antes de ampliar Social.
- R02/R03 parciais, páginas testadas 8/8 Playwright e cinco páginas LHCI dentro do orçamento. Gate explícito KYNEX_FINAL_RELEASE=1 e main rejeita marcador de revisão jurídica pendente (teste negativo aprovado). Não mesclar nem publicar a minuta.
- Próximo: 05 Astra High para Auth/dados/contas; desenvolvimento somente isolado. Sem Docker/Supabase local, testes de Auth hospedada não confirmados; exportação Community exige auditoria. Revisão legal e homologação permanecem bloqueios de release, não autorizar expansão real de público.

## Execução 05.1 — 29/12/2026
- 04 commit remoto 5f8bf5823b354b4bf3c5141d2389dcc60f5ce302, CI web 52464197597 e browser QA 52464197668 verdes, PR #18 draft.
- Unidade L3: integração no GPT-6.2 ambiente; especialista real GPT-6.3 Astra High (escopo R14 export, worktree isolada, commit local 16ba9c460ab313469f3335357e4719db3f71737b) e revisão central. Sem saldo/controle do seletor do principal. R13 encerramento de outras sessões, R14 export Community do próprio titular, R16 atalhos de privacidade; R09–12/R15 diagnosticados. Ver AUTH_REVIEW.md.
- Migração nova aditiva 20261229080000_account_export.sql em desenvolvimento, não aplicada em Supabase hospedado. Testes SQL 43/43 no descartável, teste unitário Node 172/172, Jest Android/iOS 45/45, typecheck/lint/build/check-release, Playwright 8/8, Lighthouse 5/5. Auth.local ampliado mas não executado por falta de Docker/Supabase CLI; nenhuma conta real testada.
- Produção e dados intocados, versão preservada. Não declarar 05 concluído: R09/R10/R11 homologação, R12 alteração de e-mail, R13 lista e revogação individual, R14 volume/portabilidade, R15 cascata e revogação pós-exclusão, R16 controles completos e real Auth pendentes. Não avançar para 06 antes de tratar contratos críticos do 05.
- Próxima unidade recomendada GPT-6.3 Astra High: executar Auth/Supabase local descartável, investigar confirmação segura de alteração de e-mail (callback logado, reautenticação e erro), revisar exclusão e listar sessões apenas por API suportada; depois 06. Não aplicar SQL antigo ou novo em produção até 12 e reconciliação de Community, backup, revisão legal e gates.

## Execução 05.2 em 29/12/2026

- PR #18 em rascunho. Commits GitHub 9ae83f4 e f9738c6 para a instalação isolada, 524699b para contas e 58a949f para instalação atômica de 20261228072000. Supabase local QA 52538774689 aprovado do zero. Web 52538774654 e navegador 52538774724 também passaram no mesmo SHA. Os resultados de contas, Community e regressões constam em QA_REPORT.md e AUTH_REVIEW.md. A limpeza local do UUID de importação acompanha este checkpoint.
- Integração central com dois especialistas em worktrees separadas. GPT-6.2 Sol High para instalar o teste de integração, GPT-6.3 Astra High para simular exclusão e verificar cascatas. O ambiente do editor não tinha Docker. Nenhuma conta de produção, configuração de OAuth, plano de cobrança ou versão publicada foi alterada.
- Próxima etapa recomendada em GPT-6.3 Astra High: concluir os contratos do módulo 05, revisar a retenção dos identificadores sociais em avisos e denúncias, validar volume de exportação e limites de sessões. Validar Google e SMTP externo em ambiente autorizado. As evidências parciais de R18/R23 vieram da suíte existente. Módulo 06 ainda sem liberação para expansão, publicação somente no 12 após reconciliação, revisão jurídica e homologação.

## 30/12/2026 — candidata integrada

Candidata 0.6.0-alpha.1, branch feature/foundation-lock-0.6a, PR #18. Integrados 06–11 em worktrees (Social, ofensivas e treinos); requisitos detalhados em TASKS. Sem merge/deploy. Handoff em docs/REDESIGN_HANDOFF_0.6.md. Modelo principal GPT-6.2, três especialistas reais.
Consulta somente leitura no Supabase correto retornou false para community_api, community_groups, review_cases, support_flags e histórico schema_migrations. Free plan visível. Conector nega acesso. Não reaplicar SQL histórico: reconciliar objetos, verificar cotas e recuperação, testar migrações pendentes em cópia descartável, confirmar revisão humana de termos e privacidade, homologar OAuth/SMTP e aparelhos. R46 parcial; R66 painel e fila local, homologação e ativação pendentes. R77 bloqueado.

### Evidência final

[Runbook de homologação](RELEASE_RUNBOOK.md), [handoff](../../REDESIGN_HANDOFF_0.6.md) e QA_REPORT.md atualizados. Supabase Free confirmado no painel com consumo baixo (DB 6%, MAU <1%, Realtime 0), sem mudança de plano. Toda rodada local passou, R77 continua bloqueado. Próximo passo: revisão externa, reconciliar banco e verificar CI e homologação do SHA final, conforme runbook. Nenhum redesign iniciado.

### Retomada — reconciliação e atualização com dados preexistentes

- PR #18, base remota 13dfaad8238ba951c2ad0fdfe7298e3afc1dc708. Revisão independente de migrações e segurança, sem escrita no projeto hospedado. Modelo principal e especialista GPT-6.2 do ambiente, sem telemetria de créditos.
- Preflight reforçado para PostgreSQL >=15, 15 tabelas da base com RLS, grants privados, 27 tabelas posteriores, cinco colunas, rotinas novas, domínio legado e hash dos três corpos de funções antigas substituídas. Seis cenários negativos rejeitados em transações descartáveis.
- Novo teste de atualização verifica as 17 migrações 061000–102000 com três contas fictícias, registros privados, amizade/dupla, mensagens/foto, post/resposta, recibo e denúncia anteriores. Compara exatamente todas as colunas existentes das 16 tabelas capturadas; valida fila de denúncias, proteção de bloqueio, orçamento inicial e isolamento pós-upgrade. 95 verificações PASSED no runner SQL (inclui duas execuções de migrations, 25 suítes SQL, preflights e testes negativos); não representa 95 requisitos.
- Catálogo hospedado consultado pelo SQL Editor, somente SELECT. PostgreSQL 17.12; 15/15 tabelas esperadas com RLS, 12 tabelas privadas, zero grants de acesso direto inesperados, três hashes de função correspondentes, zero colunas e rotinas novas da lista e constraint de modalidade idêntica. Histórico CLI continua ausente. Evidência favorece caminho de upgrade da base 055000, ainda não equivale a uma auditoria exaustiva do esquema nem elimina backup/homologação.
- Responsável informou que possui registro aprovado da revisão jurídica e vai fornecer detalhes; identificação/publicação e condições ainda não recebidas. Marcadores mantidos. CI de 13dfaad em fila (52812777721, 52812777590, 52812777604). Produção sem alterações. Próximo: confirmar texto aprovado, backup recuperável sob controle do proprietário, revisar inventário restante, homologar e verificar CI do novo SHA.

### 30/12 — admissão de homologação controlada

O proprietário confirmou os seis titulares existentes como beta testers contratados e confirmou Zero Trust Free. Mantemos o nome 0.6A, a URL e o Auth atual. A política Cloudflare Access para o Worker e seus previews permite exatamente os seis e-mails verificados (lista apenas no provedor), por OTP. Teste HTTP anônimo: raiz, Social, boot e SW retornam o login Access; termos, privacidade e release.json continuam públicos. Nenhuma assinatura ou faturamento criado. Não confundir este canal com lançamento público; os marcadores jurídicos continuam pendentes.

Backend: base de 30 migrações previamente consolidada, 42 tabelas com RLS. A migration de admissão `20261231014931` cria uma lista privada de UUIDs inicialmente vazia, restringe RPCs, acesso direto REST e Realtime; exportação e exclusão pelo titular continuam sujeitas aos controles já existentes. Não incluir UUIDs ou e-mails reais em arquivos. A aplicação hospedada exige admissão transacional dos seis titulares confirmados, com reativação apenas dos grants de integração previamente retidos. Os testes descartáveis cobrem conta admitida, não admitida, revogação, isolamento e direitos. O endpoint de saúde retorna somente estado e contagem, sem dados pessoais.

O gate público permanece bloqueado quando há minuta. Canal separado e explícito de homologação apenas para 0.6.0-alpha.1: valida via HTTP proteção real Cloudflare, rotas legais públicas e admissão Supabase ativa com seis contas, além dos checks de build anteriores. CI e Cloudflare devem usar esse canal apenas depois dos controles ativos. A versão final pública continua exigindo resolução jurídica. Não iniciar 0.6B.

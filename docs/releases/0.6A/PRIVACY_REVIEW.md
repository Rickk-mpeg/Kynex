# Revisão de privacidade e termos — 0.6A (minuta)

29/12/2026. R02/R03. Este documento mapeia comportamento do código candidato
e decisões a confirmar, não é parecer jurídico nem certidão de conformidade.
A identificação formal do controlador/encarregado quando aplicável não consta
de fonte autorizada no repositório. Não inferir nome civil, CNPJ, sede ou
identidade do controlador a partir de login, repositório ou e-mail pessoal.
A minutas públicas mantêm o canal kynex.app@gmail.com, sem publicar identidade
privada. A marca `data-policy-review="pending"` não pode ser removida sem a
validação do responsável.

| Tratamento | Evidência de código | Finalidade / escolha | Ponto a confirmar |
|---|---|---|---|
| Identidade e sessão | src/data/{remote,protocol,account,profile,credentials.web}.ts; features/session.ts | Cadastro, PKCE, login, cache da conta; modo local independente | Base legal, recuperação e revogação real, retenção dos registros técnicos |
| Google/avatar | remote.ts; AccountAvatar.web.tsx; 20261227234000_account_portrait.sql | Dados básicos de login, foto opcional mediante ação; não ampliar scopes | Consent screen/branding e fornecedor, sem presumir aprovação |
| Histórico, preferências e possíveis informações sensíveis | src/data/local.ts; strength/model.ts; personal/profile.ts; activity/repository.ts; journey/* | Dados de organização privados; notas opcionais podem revelar saúde | Classificação conforme finalidade e conteúdo; necessidade, minimização e base do art. 11 quando aplicável |
| GPS, fotos e mídia | activity/{location,Recorder}.ts(x), photos/storage.web.ts, DataTools.tsx, media_consent.sql | Permissão de GPS, cópia de rota e foto separadas, recodificação de avatar | Confirmar consentimentos e efeito da revogação; retenção e cópias |
| Armazenamento local | openLocal.web.ts, sqlSnapshot.ts, credentials.web.ts, public/boot.js, scripts/offline.js | IndexedDB, tokens/PKCE localStorage, convites sessionStorage; cache estático e contadores locais | Retenção local e segurança em compartilhamento de aparelho; não prometer criptografia em repouso |
| Social e comunidade | account_identity.sql, community_*.sql, src/social/* | Busca optativa, aceite, mensagens, grupos, feed voluntário, denúncia, papéis | Backend Community ainda pendente na base hospedada; validar autorização e segurança de menores |
| Exportação e exclusão | DataTools.tsx, session.ts, 20261227165554_shield.sql | Exporta registros do proprietário; exclusão com senha recente, confirmações e cascata | 05 adicionou projeções Community próprias e revogação de outras sessões; revisar exclusões intencionais, volume, cascata, retenções, outras sessões e cópias. R14/R15 em 05 |
| Denúncias | community_review.sql, docs/MODERACAO.md | Evidência limitada, fila restrita; reavaliação em 90 dias após encerramento sem expurgo automático | Designar operador identificável, política de retenção, procedimento de proteção, revisão jurídica |
| Infraestrutura e e-mail | wrangler.jsonc, Supabase Auth, docs/INFRASTRUCTURE_STABILIZATION.md | Cloudflare, Supabase, Google opcional e entrega de e-mail | País/região, operadores/controladores independentes, contratos e mecanismo internacional, prazos e SMTP real |

## Bloqueios humanos e critérios de aceitação

- [ ] Identificar formalmente controlador, canal, representante e encarregado
  quando aplicável, de acordo com a situação jurídica real; não publicar dados
  pessoais do desenvolvedor sem autorização.
- [ ] Validar finalidade, necessidade, hipótese legal (LGPD arts. 7 e 11),
  transparência, consentimentos, registros sensíveis e medidas proporcionais.
- [ ] Avaliar melhor interesse de menores, riscos dos recursos sociais,
  descoberta, mensagens e mídia, moderação, canal de atendimento e eventual
  aplicabilidade/obrigações do ECA Digital (Lei 15.211/2025).
  Avaliar orientações oficiais sobre aferição de idade e supervisão, sem
  coletar documentos ou dados adicionais nesta fase. O texto não substitui
  controles técnicos apropriados; não ampliar acesso social antes da avaliação.
- [ ] Confirmar contratos e destinos de fornecedores, mecanismo válido de
  transferência internacional e retenção de logs/backups; não declarar
  localização, prazo ou base não verificados.
- [ ] Designar operador de moderação, procedimento de resposta a incidentes,
  proteção de menores, protocolo de direitos com comprovação proporcional e
  prazos legais; revisar reavaliação de denúncias.
- [ ] Módulo 05: revisar a exportação de novas categorias, exclusão/revogação
  e recuperação (sem apagar dados reais).
- [ ] Módulos 06/10/11: reavaliar Social, mídia, flags, admin/feedback,
  sincronização, retenção, direitos e limites reais.
- [ ] Revisar texto final, confirmar aprovação humana e data antes de remover
  os marcadores de minuta em ambas páginas e permitir gate de lançamento.

Fontes oficiais consultadas em 29/12/2026:
- [Lei 13.709/2018 (LGPD)](https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm), em especial arts. 6, 7, 9, 11, 14, 18, 19, 33–36, 41, 46–48.
- [ANPD — direitos do titular](https://www.gov.br/anpd/pt-br/assuntos/titular-de-dados/direito-dos-titulares).
- [ANPD — melhor interesse de crianças e adolescentes, Enunciado 1/2023](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-divulga-enunciado-sobre-o-tratamento-de-dados-pessoais-de-criancas-e-adolescentes).
- [ANPD — ECA Digital](https://www.gov.br/anpd/pt-br/assuntos/eca-digital) e [guia de escopo e obrigações](https://www.gov.br/anpd/pt-br/assuntos/noticias/anpd-publica-guia-que-esclarece-quem-deve-cumprir-e-quais-sao-as-responsabilidades-das-plataformas-na-protecao-de-criancas-e-adolescentes).
- [Resolução CD/ANPD 19/2024 — transferências internacionais](https://www.gov.br/anpd/pt-br/acesso-a-informacao/institucional/atos-normativos/regulamentacoes_anpd/resolucao-cd-anpd-no-19-de-23-de-agosto-de-2024).

A revisão é de implementação e conteúdo; reservar parecer e decisões formais
ao responsável legal. Nenhuma aprovação foi presumida.

30/12 — O formulário opcional de suporte (flag desativada por padrão) envia descrição escolhida pelo titular, tipo do chamado e diagnóstico mínimo de versão/build/plataforma quando selecionado. Não envia fotos, credenciais ou histórico automaticamente. A fila é restrita a operadores designados; o chamado entra no export do titular e é removido em cascata junto à conta. A política de retenção dos chamados e a designação do operador dependem da revisão humana antes da ativação. O e-mail institucional continua como alternativa voluntária.

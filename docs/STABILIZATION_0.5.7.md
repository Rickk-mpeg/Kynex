# KYNEX 0.5.7 — Stabilization

## Estado e evidências

- Baseline main 6d248a2cf2612c8aebe2b66070e120498a281156. Produção 0.5.6-rc.1, build 6d248a2cf261, Worker 28df30a6-28ee-4ab6-96c1-5d6ce7a78c2c. Páginas legais retornavam Unmatched Route.
- Banco correto ujjanxahcznhbwvvwcgx, Free, 15 tabelas com RLS, 5 contas e 52 registros sincronizados na auditoria de 28/12. Sem histórico de migrações da CLI. Nenhum dado individual foi lido.
- CI da candidata f8939e31379239a9d9ff954fb00f97a1ee22d7c4: [execução 52230679372](https://github.com/Rickk-mpeg/Kynex/actions/runs/52230679372), sucesso. npm ci, varredura de segredos, npm audit (0 vulnerabilidades), tipagem, lint, 157 testes Node, 27 Jest Android, 27 Jest iOS, 9 scripts SQL com PGlite, build e 50 caminhos de cache. O build de PR usa a configuração de preview. O antigo teste SQL de ofensivas falhava por referência PL/pgSQL ambígua a b; foi corrigido. Os testes não equivalem a OAuth real ou testes em aparelhos físicos.
- Equipe real da primeira etapa: orquestração, mobile/GPS (fe62758), recuperação/sincronização (c6d3ea3), ofensivas (45e3350). Revisão independente mobile identificou transferência de mídia antes do filtro e risco de perder acesso à chave legada após importar. Correções integradas em f8939e3.

## Implementações

- Cadastro e login existentes por Google/e-mail preservados. UUID Supabase canônico, usuário único e foto única no perfil e Social. Foto Google opcional, seleção/captura, remoção e imagem temporária por conta. O servidor preserva a associação por chave legada. A ativação Social confirma o usuário existente; o app não exige nova senha.
- Recuperação: prévia, contagem, autorização de propriedade, exportação prévia, validação do formato kynex-7 e importação transacional com IDs e conflitos preservados. Arquivo remoto legado acessível para a conta. O usuário precisa dos dados reais da origem.
- Sincronização privada: filas, revisões, conflitos, retry, retorno offline. Novo filtro servidor antes de retornar fotos ou rotas sem consentimento. Duas instalações simuladas e isolamento testados; validação real pendente.
- Ofensivas: treinos históricos válidos recompõem índice e dias fechados, sem duplicar créditos. Em dupla, os dois participantes aceitos precisam de atividade válida sincronizada no dia de Brasília. Dias protegidos mantêm continuidade sem exigir treino nem emitir crédito extra. A recuperação não inventa atividades. A dupla legada sem estado semanal tem limitações para descanso avulso.
- Onboarding de permissões após entrada, configuração no perfil; GPS espera sinal válido e oferece manual sem rota. Não há garantia de funcionamento em segundo plano.
- Feed: publicação voluntária, pares aceitos, comentários e reações, remoção e bloqueio testados via SQL. Avatares referenciados por vínculo autenticado. Não há grupos nesta versão.
- Documentos públicos estáticos em /privacidade/ e /termos/, sem autenticação e com cache versionado.

## Google OAuth

No console KYNEX (kynex-519023), Google externo em produção, 0/100 na cota exibida para escopos não aprovados; nenhum limite geral de dez confirmado. Email, Google e confirmação de e-mail habilitados no Supabase. Vinculação manual permanece desativada. Supabase pode vincular identidades por e-mail verificado de acordo com suas regras. Teste real de mesma conta, recuperação e Google requer sessões reais autorizadas. Se usuário Google precisar de senha, usar recuperação pelo e-mail confirmado. Após publicar os documentos, verificar Branding e Central de verificação. A aprovação do Google e a revisão jurídica não são automatizadas.

## Migrações e release

As nove migrações antigas permanecem no histórico do Git e foram executadas manualmente. **Não reaplicar as antigas nem resetar o banco.** Confirmar a estrutura e executar apenas, nesta ordem, 20261227234000_account_portrait.sql, 20261227235000_streaks.sql e 20261227235500_media_consent.sql. Ensaio com rollback, verificar estrutura e totais, então aplicar uma vez e confirmar. O SQL é compatível com clientes anteriores. Verificar proteção de RPCs, testes com dados sintéticos e nenhum reset.

Merge seguro depende de CI verde e banco compatível. Cloudflare publica a main separadamente do Actions. Confirmar release.json, HTML, manifest, sw.js, páginas legais e tela de conta. Para rollback, preservar o deploy anterior e manter migrações aditivas; não limpar dados do navegador.

## Recuperação dos treinos

1. Baixe cópia local no dispositivo original se houver opção disponível. Não apague o navegador ou Expo Go.
2. No endereço atual, entre na sua conta correta. Abra Meu perfil → Backup e recuperação e pause sincronização.
3. Se houver chave legada do Social, preserve-a, confirme o vínculo da conta correta, depois revise perfil local detectado ou JSON compatível. Se disponível, consulte o arquivo remoto da própria conta.
4. Confira contagem e conflitos, baixe backup de destino, confirme a importação. Ative sincronização com opções de mídia independentes. O navegador não acessa o IndexedDB de outra origem; origem 0.4/Expo Go sem exportador compatível demanda migração específica nessa instalação. Dados reais do proprietário não foram declarados recuperados.

## Pendências de homologação externa

- Auth real (cadastro, e-mail, recuperação, Google/recusa, sessão expirada e vínculo seguro) e duas sessões físicas. O runner test:auth exige instância Supabase local e confirmação de e-mail de teste; não é parte da CI atual.
- Registro GPS com sinal real, bloqueio de tela e revogação, instalação e atualização em Android/iOS/desktop; restauração dos dados reais.
- Revisão jurídica dos documentos, privacidade de menores, homologação Google e revisão de cotas. Nenhum serviço pago introduzido.
- Acompanhar validação e implantação no [PR 13](https://github.com/Rickk-mpeg/Kynex/pull/13). Verificar a versão publicada no endereço https://kynex.hcordeirobrito.workers.dev/release.json.
- Não iniciar 0.5.8 até nova aprovação.

# Contas e Auth — checkpoint parcial 05

29/12/2026. Base 5f8bf5823b354b4bf3c5141d2389dcc60f5ce302, PR #18 draft.
A produção continua 0.5.8-rc.1; nenhuma credencial, conta real, projeto hospedado
ou configuração Google foi alterada.

| ID | Estado auditado e evidência | Próximo passo |
|---|---|---|
| R09 | Google PKCE em access.ts/remote.ts/session.ts; metatag pública presente; disponibilidade via auth settings não equivale a login | Validar branding e login real com conta descartável autorizada após gates, preservar callbacks e escopos. Não abrir público por teste. |
| R10 | Recuperação via resetPasswordForEmail, callback PKCE e updateUser; auth.local.mjs existente | Executar Auth/Mailpit local real, depois SMTP autorizado e callback em preview. Verificar recuperação em sessão já aberta sem trocar titular. |
| R11 | syncProfile upsert idempotente e leitura; renameProfile atualiza por UUID, sync ao retornar/online; avatar/identidade cache | auth.local ampliado com duas sessões do mesmo UUID e atualização via outra sessão. Homologar real entre dispositivos, sem dados reais. |
| R12 | Alterar senha com current_password existente; não há alteração de e-mail completa | Projetar alteração de e-mail com confirmação dos endereços exigidos, verificação de titular, PKCE e reautenticação. openLink retorna se account ativa; resolver callback correto e falhas antes de implantar. Não implementar atualização direta e desprotegida. |
| R13 | Nova ação de encerrar outras sessões (verificada por token e ID). Sem lista/identificação individual de dispositivos e sem revogação instantânea de JWT. | Homologar Auth local com duas sessões, depois avaliar lista e revogação individual por API suportada, sem expor IP/UA ou tocar auth.sessions diretamente. |
| R14 | Export local/conta existente; nova migração aditiva amplia export próprio da Community. | Testar volume de mídia/JSON, direitos de acesso incluindo itens excluídos, export real e prévia em instância descartável. |
| R15 | Exclusão existente em Shield, exige AMR senha recente e expected, cascata; DataTools confirma e preserva backups. | Auditar cascatas Community, revogar sessões, retenção/denúncias e eliminação no cache; testes descartáveis, nunca apagar usuário real neste fluxo. |
| R16 | DataTools já separa opt-in de sincronização/foto/rota; configuração de descoberta no Social e ofensiva em tela própria. Card central novo aponta a esses controles, sem duplicar estado. | Integrar novos controles de visibilidade/contato no 06 e individualização de notificações no 11; testar conta autenticada. |

## Sessões e exportação

A revogação utiliza o método de logout do mesmo SDK Supabase: obter a sessão,
confirmar `getUser(jwt)` contra o UUID esperado e chamar a operação
`logout?scope=others` com o token **daquele** usuário. A implementação do SDK
pinned usa `auth.admin.signOut(jwt, scope)` para esse endpoint; não é service
role nem privilégio de operador, não usa credencial administrativa e não registra
tokens. A confirmação do usuário precede a ação. O JWT de sessão revogada pode
permanecer válido até expirar; os registros offline não são apagados. O teste
auth.local permanece restrito a API e Mailpit da instância local.

A migração 20261229080000_account_export.sql mantém RPC, guard, expected, ACL e
exclusão existentes. A função auxiliar privada não é executável por clientes;
campos são explícitos, apenas registros do titular e conteúdo comunitário
próprio autorizado. Não inclui conteúdo privado de terceiros, tokens,
credenciais, denúncias/evidências, convites ou textos de eventos alteráveis por
outros. Bloqueio/saída de grupo revogam acesso à respectiva exportação
comunitária. Projeções de amizade já acessíveis continuam no contrato legado.
O JSON não é criptografado; tamanho/paginação e direitos em casos de dados
omitidos exigem revisão do responsável. A migração requer Community completa.
O PGlite valida os objetos, não equivale a GoTrue/PostgREST ou banco hospedado.
CLI e Docker não estavam disponíveis; antes de aplicar, reconciliar histórico
real e testar advisors, restaurabilidade e permissões no projeto descartável.

Fonte oficial consultada: [Supabase signOut](https://supabase.com/docs/reference/javascript/auth-signout),
[escopos de logout](https://supabase.com/docs/guides/auth/signout),
[sessões](https://supabase.com/docs/guides/auth/sessions) e
[changelog](https://supabase.com/changelog.md), em 29/12/2026.

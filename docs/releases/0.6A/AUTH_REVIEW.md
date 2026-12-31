# Contas e Auth — checkpoint parcial 05

29/12/2026. Integração 58a949fb50816c2c2630d79dd038a0fbf2e25986, PR #18 draft.
A produção continua 0.5.8-rc.1; nenhuma credencial, conta real, projeto hospedado
ou configuração Google foi alterada.

| ID | Estado auditado e evidência | Próximo passo |
|---|---|---|
| R09 | Google PKCE em access.ts/remote.ts/session.ts; metatag pública presente; disponibilidade via auth settings não equivale a login | Validar branding e login real com conta descartável autorizada após gates, preservar callbacks e escopos. Não abrir público por teste. |
| R10 | Recuperação PKCE e senha nova testadas com GoTrue e Mailpit no CI 52538774689 | Conferir SMTP e callback real no preview autorizado. |
| R11 | Duas sessões do mesmo UUID confirmaram leitura do nome atualizado. O formulário exibe mudanças remotas quando não há rascunho | Validar avatar e dispositivos físicos. |
| R12 | Senha e solicitação de novo e-mail com reautenticação isolada. O CI confirmou os dois endereços e o mesmo UUID após novo login | Homologar links e configuração no provedor antes de publicar. |
| R13 | O CI confirmou a revogação de renovação das demais sessões, mantendo a atual | Avaliar lista e revogação individual por API suportada, sem tocar diretamente em auth.sessions. |
| R14 | Exportação do próprio perfil com verificação de titular via PostgREST, testes Community no PGlite | Testar volume de mídia e revisar itens excluídos. |
| R15 | A exclusão da conta sintética impediu consulta e renovação da sessão. Cascatas, limites de titular e limpeza do vínculo de importação cobertos por testes | Resolver retenção, cópias externas e resíduos de moderação. Ver 05.2. |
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
A CLI e o Docker rodaram no CI 52538774689. Antes de aplicar, reconciliar histórico
real e testar advisors, restaurabilidade e permissões no projeto descartável.

Fonte oficial consultada: [Supabase signOut](https://supabase.com/docs/reference/javascript/auth-signout),
[escopos de logout](https://supabase.com/docs/guides/auth/signout),
[sessões](https://supabase.com/docs/guides/auth/sessions) e
[changelog](https://supabase.com/changelog.md), em 29/12/2026.

## Incremento 05.2 em 29/12/2026

A troca de e-mail requer endereço atual confirmado, identidade de e-mail e senha.
Uma conta com segundo fator verificado não usa esse fluxo. A sessão temporária
usa armazenamento em memória e outro identificador, sem renovação. A operação
verifica o UUID do titular antes e depois de validar a senha. A interface só
anuncia pedido de confirmação se o servidor retornar o endereço pendente.
O aplicativo preserva a sessão aberta no retorno, remove parâmetros da URL e
consulta o servidor para atualizar o estado. Para recuperação de senha, sair e
pedir novo link. Homologar também links expirados, reenvio, navegador diferente,
OAuth e configuração real de confirmação dupla antes da liberação.

A exclusão testada em scripts/test-account-removal.sql inclui autorização,
janela de cinco minutos, UUID esperado, cascatas de conversas, posts, respostas,
grupos com sucessão de responsável, eventos, contabilização de imagens e
isolamento de terceiros. A confirmação informa que a conversa direta desaparece
para os dois. As denúncias podem conservar o UUID social em feed_reports.comment_member
e o evento de reação em community_notices.event_key. Esses campos não aparecem na
exportação testada. Definir retenção, desvinculação e acesso antes de publicar.
A origem local já importada mantém a indicação de uso sem UUID da conta apagada.
Backups, originais legados e dados em outros dispositivos exigem revisão separada.

### Reproduzir a instalação de teste

O fluxo KYNEX Supabase local QA instala a CLI 2.122.0 com hash verificado no
runner, aplica as migrações em banco descartável e usa somente a chave publicável
local. Ver .github/workflows/supabase-local-qa.yml para os comandos exatos.
Em máquina própria use um ambiente isolado com Docker, Node 24 e dependências
instaladas por npm ci. Inicie supabase start na raiz de uma cópia de teste.
Disponibilize EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY da instância de loopback no
ambiente do processo. Rode npm run test:auth e node apps/mobile/tests/community.local.mjs.
As portas são 54321 para a API e 54324 para o Mailpit. Os scripts criam usuários
sintéticos aleatórios. O de Auth testa a remoção apenas da sua própria conta
recém-criada. Não redirecionar as portas para serviços remotos. Encerrar com
supabase stop. A remoção de volumes sem backup do workflow vale apenas no runner
efêmero do CI. Não executar reset ou db push em banco hospedado.

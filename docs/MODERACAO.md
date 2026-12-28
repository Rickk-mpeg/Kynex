# Moderação e retenção da Community 0.5.8

## Quem faz a revisão

A equipe responsável pelo projeto deve designar um operador autorizado do banco antes do piloto. Apenas quem já tem os privilégios de operação necessários pode acessar a fila. A migração `20261228070000` mantém a RLS, sem conceder acesso a clientes ou administradores de grupo. A fila privada funciona via SQL. O painel do aplicativo continua oferecendo denúncia, bloqueio e ações locais de moderação conforme o papel de cada membro.

A trilha registra o papel de conexão e o papel efetivo do PostgreSQL, o horário e a decisão. Papéis compartilhados podem impedir a identificação individual. Nessa situação, correlacionar horário e caso com registro restrito de operador autenticado do provedor. Sem rastreabilidade suficiente, encaminhar ao responsável antes de proceder. Administradores do próprio banco têm capacidade técnica de alterar a trilha.

## Triagem e resposta

1. Consultar a fila diariamente durante o piloto. Priorizar ameaças, exposição de dados, assédio e contato inadequado com menores. Diante de risco iminente, acionar imediatamente o responsável de proteção e os canais oficiais cabíveis. Usar `escalated` para suspender o encerramento até revisão humana.
2. Verificar apenas o registro de origem identificado por `source` e `source_key`. Em `reports`, a chave é `pair` e a denúncia legada bloqueia a conversa toda. Nas demais tabelas a chave é `id`. A fila dispensa cópias do conteúdo, da imagem e do denunciante. A evidência pode ser limitada a texto, categoria, referência ou resumo criptográfico da imagem. A exclusão da relação pode remover o registro legado. Não presumir que exista uma cópia recuperável.
3. Restringir a análise ao necessário. Não divulgar quem denunciou, copiar imagens privadas, solicitar material sensível, abrir histórico de treino ou reunir os envolvidos em conversa. Não enviar evidências pelo Git, logs, ferramentas de chat ou e-mail. Para atendimento e contestação usar kynex.app@gmail.com, sem anexos sensíveis.
4. Conferir os fatos e as permissões. Os controles existentes permitem bloquear, moderar conteúdo de grupo e remover integrantes conforme o papel. Encaminhar ao responsável situações que exigem ação administrativa adicional. A decisão registrada não exclui conteúdo nem suspende contas. Usar `action_taken` somente depois de verificar a ação autorizada. Quando a prova for insuficiente, usar `insufficient`. Na ausência de violação, usar `no_violation`.
5. Reabrir por `triage` caso surjam fatos novos, uma contestação ou autorização de retomada após escalonamento. Em caso de conflito de revisão, reler o caso antes de decidir.

## Consultas internas

Listar até 30 pendências por página. Para continuar, acrescentar o filtro `(received,id) > ($1,$2)` usando o último par retornado.

```sql
select id, revision, stage, source, source_key, reason, received
from kynex_private.review_cases
where stage <> 'closed'
order by received,id limit 30;
```

Executar a chamada parametrizada abaixo com o UUID do caso, a revisão observada e uma decisão válida. A revisão começa em zero. Para encerrar, entrar primeiro em análise com `triage`. Consultar a trilha em `kynex_private.review_history` por `case_id` e ordenar por `revision`.

```sql
select kynex_private.review_case($1::uuid,$2::int,$3::text);
```

As denúncias em uma mensagem específica ficam em `direct_reports`. Só o destinatário com amizade ativa pode enviar um motivo para aquela mensagem. Ficam o texto, o identificador e, para foto, o resumo criptográfico. O botão de denúncia da conversa inteira continua bloqueando o contato. Bloquear alguém no grupo dispensa amizade e impede contato entre os dois UUIDs de conta mesmo após recriar o perfil Social.

## Retenção

O piloto propõe reavaliar a necessidade das evidências 90 dias após o encerramento. A revisão jurídica desse prazo e do atendimento a menores segue pendente. Não há expurgo automático. Verificar semanalmente os casos vencidos.

```sql
select id, revision, source, source_key, review_due
from kynex_private.review_cases
where stage='closed' and review_due <= now()
order by review_due,id limit 30;
```

Se houver justificativa documentada para conservar a evidência, registrar `retain` para reavaliar em 90 dias. Em investigação aberta ou necessidade de preservação, usar `escalated`. Se a retenção tiver perdido a finalidade, encaminhar para minimização ou descarte autorizado e documentado, preservando a trilha mínima. Não executar exclusões sem autorização específica. Não prometer apagar cópias externas ou backups dos provedores.

## Validação

Em ambiente descartável, executar `node scripts/test-db.mjs`. O script `test-community-review.sql` verifica bloqueio de papéis da aplicação, cinco origens, transições, decisões concorrentes com revisão desatualizada, reavaliação, deduplicação e exclusão de dois denunciantes da mesma publicação. Ainda é necessário confirmar no Supabase as permissões reais e o procedimento de identificação do operador.

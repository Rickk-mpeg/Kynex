# Roteamento de modelos e créditos

Autorização explícita do proprietário (28/12/2026): alternar quantas vezes for útil entre modelos GPT 6 a 6.3 e esforços disponíveis de leve a máximo, para economizar créditos mantendo qualidade. Selecionar Standard quando disponível; a autorização não cria capacidade técnica. O agente principal não deve alegar que alterou o seletor/modelo se não ocorreu. Se o ambiente disponibilizar delegação real com escolha de modelo, usar quando trouxer benefício concreto e respeitar AGENTS.md, arquivos isolados e integração central. Se não houver troca automática, indicar ao proprietário o modelo da próxima etapa e registrar o ponto exato de retomada. Não inventar nomes, esforços ou estimativas de franquia; verificar opções disponíveis. Use o mais econômico capaz de concluir, escale em risco de segurança, arquitetura, erros recorrentes e integração; reduza em texto, tarefas repetitivas e execução de testes. Não reduzir rigor de QA para economizar.

| Módulo | Modelo inicial proposto |
|---|---|
| 01 Auditoria e arquitetura | 6.3 Astra High |
| 02 QA automatizado | 6.2 Sol High |
| 03 Landing, SEO e Google | 6.2 Sol Medium |
| 04 LGPD, termos e privacidade | 6.2 Sol High |
| 05 Autenticação e contas | 6.3 Astra High |
| 06 Social, mensagens e grupos | 6.3 Astra High |
| 07 Ofensivas e gamificação | 6.2 Sol High |
| 08 Musculação e fichas | 6.2 Sol Medium |
| 09 Biblioteca de exercícios e mídias | 6.2 Sol Medium |
| 10 Sincronização, backup e PWA | 6.3 Astra High |
| 11 Administração, suporte e flags | 6.2 Sol High |
| 12 Auditoria final e publicação | 6.3 Astra High |

Tarefas simples: GPT-6 Luna Light ou 6.1 Terra Medium se disponíveis; 6.2 Sol Medium para implementação rotineira; High para testes/refatoração; 6.3 Astra High para Auth/RLS/arquitetura, bugs complexos e release. Máximo somente se dificuldade justificar. Registrar modelo real, tarefas delegadas, evidência e próximo recomendado. Não confundir custo por token com franquia da assinatura.


## Política obrigatória: limites objetivos de roteamento

Os números abaixo são **limites operacionais internos do KYNEX**, não preços, limites oficiais da OpenAI nem previsões de créditos. Avaliar antes de cada unidade de trabalho e reavaliar ao final da unidade ou a cada 15 minutos de trabalho ativo quando houver relógio disponível. Espera de CI, build, rede ou aprovação externa não é tempo de raciocínio e não justifica escalar.

### 1. Classificação inicial (prevalece a condição de maior risco)

| Nível | Critério mensurável | Preferência inicial |
|---|---|---|
| L0 — mecânico | 1–2 arquivos de texto/configuração não crítica, até 80 linhas humanas estimadas, sem mudança de lógica, API, permissões ou dados | GPT-6 Luna Light; Medium se necessário |
| L1 — simples | 1–3 arquivos funcionais, até 150 linhas humanas estimadas, um módulo, sem mudar contrato público, schema, autenticação ou sincronização | GPT-6.1 Terra Medium ou 6.2 Sol Light/Medium |
| L2 — intermediário | 4–8 arquivos funcionais ou 151–400 linhas humanas estimadas ou integração de dois módulos, sem condição crítica abaixo | GPT-6.2 Sol Medium; High se necessário |
| L3 — complexo/crítico | 9–15 arquivos funcionais, mais de 400 linhas humanas estimadas, 3+ módulos, ou qualquer mudança em Auth/OAuth, RLS/RPC, migração, isolamento de contas, dados privados, exclusão, backup/restore, sincronização, segurança, administração, release/rollback | GPT-6.3 Astra High; alternativa 6.2 High se indisponível e capaz |
| L4 — excepcional | Incidente de segurança/perda de dados confirmado, bloqueio arquitetural reproduzido ou falha persistente L3 após limite de tentativas | GPT-6.3 Astra no maior esforço disponível, só para o diagnóstico/decisão bloqueante |

Contar arquivos-fontes humanos (não lockfile gerado, artefatos, dependências ou mídia) e linhas adicionadas/removidas previstas ou observadas; usar a maior classificação aplicável. Escopo maior que 15 arquivos funcionais deve ser dividido em unidades coerentes, mantendo integração e revisão L3, não tratado como tarefa mecânica. O risco tem precedência sobre tamanho: uma alteração de uma linha em RLS pode exigir L3. Não inflar contagens para justificar modelo caro. Modelos/esforços são preferências condicionadas ao seletor real; usar o equivalente disponível mais econômico capaz de respeitar o risco.

### 2. Limites por tentativa e escalonamento

- Manter o modelo inicialmente escolhido até um checkpoint útil: implementação testável, diagnóstico com evidência ou commit seguro. Não trocar a cada mensagem, arquivo ou chamada de ferramenta.
- Escalar um nível de esforço ou modelo se houver **2 tentativas de correção distintas com a mesma falha reproduzível**, ou **15 minutos de trabalho ativo sem novo diagnóstico verificável**, ou descoberta de condição L3/L4. Registrar erro, hipóteses tentadas e teste antes de escalar. Não repetir a mesma tentativa sem mudança material.
- Se descoberta de risco crítico (L3), escalar antes de alterar o código correspondente, mesmo que seja pequeno. Nunca delegar autorização, migração de produção ou decisão final de segurança/release exclusivamente a um modelo leve.
- Se L3 High falhar após 2 abordagens distintas ou 15 minutos sem evidência nova, usar o maior esforço disponível apenas para resolver o bloqueio. Após **1 unidade de diagnóstico de até 20 minutos ativos** nesse esforço, reavaliar: se não houver hipótese testável, salvar checkpoint e pedir decisão/acesso ao responsável. Proibido fazer loop sem progresso.
- Se a falha for falta de acesso, autenticação externa, timeout de rede, fornecedor indisponível ou limite de ambiente, não escalar modelo automaticamente: registrar blocker, tentar alternativa autorizada e barata uma vez quando apropriado ou pausar.
- Não existe obrigação de passar por todos os níveis: salto direto a L3/L4 quando houver risco claro; não gastar chamadas só para provar que um nível inferior falha.

### 3. Redução de modelo e prevenção de alternância excessiva

- Rebaixar para o nível mais econômico adequado assim que a causa raiz/contrato estiver documentado, as decisões críticas forem revisadas e a próxima unidade for independente e L0/L1/L2. Ex.: Astra High define RLS e casos negativos; Sol Medium implementa UI já especificada; Luna Light atualiza textos.
- Após **2 unidades consecutivas aprovadas no mesmo módulo, sem regressão nem requisito crítico pendente**, testar um nível inferior na próxima unidade não crítica. Se o teste falhar por limitação do modelo, retornar ao anterior; não rebaixar de novo até novo checkpoint.
- Não rebaixar na revisão de RLS, migrações, exclusão de conta, segurança, preservação de dados ou gate de deploy. Revisão de qualidade final permanece L3 mesmo quando execução mecânica dos comandos é barata.
- Limite anti-loop: no máximo **2 trocas voluntárias na mesma unidade de trabalho**; uma terceira só se houver mudança material de risco, com justificativa e checkpoint. Não há limite total de trocas no projeto, conforme autorização do proprietário.
- Rodar comandos determinísticos, buscas, testes repetitivos e formatação com ferramentas/scripts; não usar o modelo mais caro apenas para aguardar CI, copiar saída ou reexecutar testes.

### 4. Gestão de franquia quando houver telemetria confiável

- Usar Standard quando disponível. Nunca habilitar velocidade cara, comprar créditos, contratar serviço ou gerar cobrança sem autorização específica.
- Se a plataforma realmente mostrar saldo de uso **restante da janela atual**, registrar a fonte e o horário. Acima de 30%: roteamento normal; 11–30%: reservar High/Maximum para L3/L4, concluir unidade corrente e salvar checkpoint; 6–10%: evitar iniciar módulos grandes, priorizar testes essenciais, commits seguros e registro de blockers; 5% ou menos: salvar checkpoint e encerrar em estado seguro. Nunca omitir teste essencial ou publicar inseguro para caber na franquia.
- Sem telemetria, não inventar percentuais, tokens restantes, tempo de reset ou custo por modelo. Usar os limites de tentativas, risco e checkpoints acima; se o sistema emitir aviso de limite, salvar imediatamente. Não usar troca de modelo como tentativa de contornar limites do provedor.

### 5. Registro de roteamento em CHECKPOINT.md

Para cada unidade concluída ou troca material, registrar: módulo/IDs, motivo (L0–L4 e gatilho), modelo/esforço anterior e novo **realmente disponível/utilizado**, número de arquivos/linhas estimado ou medido, tentativas e tempo ativo quando mensurável, último teste/resultado, SHA e próxima ação/modelo. Se a troca não for possível tecnicamente, marcar `troca recomendada — ação manual`; não afirmar que o seletor mudou. Ao iniciar nova sessão, ler o checkpoint antes de repetir trabalho.

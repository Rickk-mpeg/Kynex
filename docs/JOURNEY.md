# KYNEX 0.3 — Journey

> **Acesso atual:** [KYNEX 0.4 no navegador](https://kynex-04.snowypause64.chatgpt.site/). Consulte [PWA 0.4](PWA_0.4.md) para o fluxo atual, limites e validação. As instruções e resultados abaixo registram a versão anterior; não exigem Expo Go para testar a PWA.

> [Master 0.3.2 update](MASTER_0.3.2.md) takes precedence for schema 6, activity photos, planning, protected days and rewards. Earlier test reports describe their respective snapshots.

> For 0.3.2 see [daily streaks](STREAKS.md), [schema 5](DATABASE_SCHEMA.md) and [validation](QA_0.3.2.md). The historical base64 cap and prior test counts below refer to earlier builds.

Versão Android focada em transformar o histórico de musculação em rotina diária.

## Entrega
- Agenda mensal local com treino, descanso planejado e dia protegido.
- Home com próximo treino, ofensiva, nível e XP.
- XP de treino concluído derivado do histórico, sem premiar carga, duração ou excesso de sessões.
- Ofensiva respeita descanso planejado e fins de semana sem treino; dias explicitamente protegidos não quebram a sequência.
- Mapa corporal frontal/traseiro com estado estimado a partir do último estímulo. A interface informa que não é medição médica.
- SQLite schema 3 com registros Journey isolados por proprietário.
- Android permanece a única plataforma declarada. Nenhum serviço pago foi adicionado.

## Fora da 0.3
GPS/corrida, treinador por voz, Health Connect, Wear OS/Galaxy Watch, widgets, Social e IA continuam fora do escopo.

## Validação
Antes de integrar: lint, TypeScript, testes existentes e teste físico Android. A 0.2 permanece como base e não deve ser apagada até a 0.3 ser validada.

## Correção 0.3 para teste no Android
Extraia o ZIP inteiro em uma pasta curta (por exemplo C:\Kynex). Com Node.js 24 no Windows, o atalho histórico `INICIAR-KYNEX.cmd` abria a demonstração. Foi retirado na preparação 0.6A; para desenvolvimento local, use `npm ci` e `npm run demo` na raiz. Para acessar a PWA atual, consulte o [README](../README.md). Mantenha a janela aberta e leia o QR pelo Expo Go compatível com SDK 58 na mesma rede privada. A primeira instalação baixa as dependências. O modo demonstração usa SQLite local separado da conta real. Reiniciar a demonstração apaga também a agenda e as fotos locais.

A agenda alterna mês e semana. A repetição cria quatro ocorrências independentes, contando a selecionada. O escudo é manual para fechamento ou pausa. Só uma falta em dia útil já encerrado e sem proteção interrompe a sequência. Dias sem treino não somam pontos. Há 40 XP por data local com treino concluído, mesmo ao repetir a sessão. O mapa usa o grupo cadastrado e séries concluídas. O tempo desde a atividade não mede recuperação.

Uma foto recortada por treino pode ser escolhida na galeria. O limite local é de 1,5 milhão de caracteres base64 por foto. A foto não é enviada para um servidor. As miniaturas usam a primeira foto disponível do dia.

Validação em ambiente Linux com Node 24: 19 testes Node, 4 de navegação/interface, ESLint, TypeScript, prebuild e exportação Hermes Android aprovados. Sem APK por indisponibilidade do plugin Foojay no Gradle e dos manifestos do SDK. Pendentes teste do atalho no Windows e uso em aparelho físico, incluindo seletor de fotos e TalkBack. Manter o PR em rascunho.

## Correção 0.3.1 — execução de musculação

- Visualizar uma ficha é independente de iniciar uma sessão. Os dados planejados e a última carga são referências, não obrigações.
- A série seguinte é registrada em transação SQLite, com índice esperado e proteção de toque repetido. Sem meta de séries, o usuário decide quando encerrar. Repetições reais e carga são opcionais; nenhum valor é inventado.
- O descanso usa prazo absoluto. Pausar, pular, desfazer ou descartar invalidam o alerta ativo; retomar não reativa prazo antigo. O treino em andamento é recuperado no mesmo armazenamento local.
- Com o app aberto, áudio local e vibração são solicitados separadamente. O áudio usa a política de silêncio do Android. O aviso opcional na tela bloqueada usa um canal de notificações locais, com som e vibração, sem push remoto. A autorização é explícita; a disponibilidade e o horário dependem do Android, das permissões, do modo Não Perturbe e da economia de bateria.
- A marcação persistente do alerta prioriza não duplicar sinais. Uma interrupção exatamente entre marcar e emitir pode suprimir um aviso; o cronômetro e as séries continuam recuperáveis.
- Nenhuma nova tabela ou migração: os campos adicionais do payload são opcionais, preservando as sessões e o histórico anteriores. As versões anteriores não devem regravar sessões já abertas pela 0.3.1.
- Verificar em aparelho Android: toque rápido, descanso, pausa, modo silencioso e vibração, tela bloqueada, retorno ao app, carga opcional, histórico, modo offline e TalkBack. O sinal físico e a pontualidade em segundo plano não são comprovados por mocks.
- Na data desta correção, a 0.4 ainda não havia sido iniciada. A 0.4 posterior abriu o Social na PWA; IA e academias seguem adiadas.

### Resultado automatizado da 0.3.1

Executado em Node.js 24.24.0: ESLint e TypeScript aprovados; 22 testes Node e 6 testes Jest Android aprovados (28/28). As verificações de alertas simulam APIs nativas, mantendo o banco SQLite e o coordenador de sessão reais no teste. Os módulos expo-audio e expo-notifications correspondem às versões listadas na matriz local do SDK 58. Não equivale a validação física ou APK assinado.
Exportação Android Hermes executada com sucesso; bundle e áudio local incluídos (dist não versionado).

<a id="032"></a>
## 0.3.2 — Progressão

Estas regras substituem as descrições anteriores para a versão 0.3.2. A versão permanece em validação Android.

### Registro e integração

- Cada item da ficha aceita mínimo e planejado opcionais. Com os dois preenchidos, mínimo ≤ planejado. Sem mínimo, um registro confirmado valida o exercício. Sem planejado, o usuário encerra livremente.
- Abaixo do mínimo o exercício fica incompleto. A partir do mínimo é válido. Atingir o planejado conclui o objetivo e ultrapassá-lo marca uma série adicional. O histórico conserva as séries realizadas mesmo num registro parcial.
- Uma sessão encerrada com ao menos um exercício válido conta para o dia e a ofensiva. A data local de encerramento é preservada. Carga e esforço são opcionais. A comparação usa as últimas referências disponíveis do mesmo exercício, separadas do gráfico de máximas por sessão.
- O extrato fica em Início → Ver progressão e extrato. É possível consultar regras, níveis, dias protegidos, revisões e lançamentos por data.

### XP local

| Evento | XP | Limite por conta |
|---|---:|---|
| Cadastro concluído na nova versão | 100 | Uma vez |
| Primeiro treino válido | 50 | Uma vez, sem histórico anterior de treino pontuado |
| Atividade válida ou descanso registrado | 40 | Um dos dois por data local |
| Revisão confirmada de treino válido do dia | 10 | Uma por dia |
| Revisão da semana com atividade ou descanso pontuado | 20 | Uma por semana |
| Semana respeitada | 100 | Uma por semana encerrada, de segunda a domingo |

Os bônus reconhecem a rotina. Carga maior ou menor, esforço e volume extra não mudam o saldo. Escudos isolados protegem a sequência e não geram XP. Para a semana respeitada, os eventos devem ter sido criados até o próprio dia. Cada treino planejado em dia útil deve ter uma sessão válida correspondente, descanso ou escudo. Se uma ficha foi especificada, a sessão deve corresponder a ela. É necessário ao menos um descanso registrado ou treino previsto efetivado em dia sem proteção. A reconciliação em Início ou Progressão considera descansos planejados que já chegaram e registra o fechamento da semana mesmo quando não houve bônus. Eventos antigos sem data de criação permanecem na agenda, sem crédito retroativo.

### Mapa muscular

As 16 regiões usam os vínculos dos 29 exercícios oficiais e as regiões informadas em exercícios personalizados. O desenho masculino, feminino ou neutro é uma preferência local no cadastro e perfil. Não altera pontuação nem estimativas. A visualização por nome também permite selecionar regiões.

Vermelho indica registro hoje. Amarelo corresponde a uma janela visual em andamento. Verde indica janela transcorrida. Cinza significa ausência de registro reconhecido. A base da janela é 36 horas para o grupo principal e 24 para secundários. A indicação leve reduz 6 horas e intensa soma 12. Séries após a primeira somam 2 horas cada até 6. Registros sobrepostos nas últimas 72 horas somam 4 horas por ocorrência adicional até 12. A janela mais longa prevalece. São parâmetros de visualização sem validação fisiológica. Não determinam aptidão para treinar.

### Dados, riscos e verificação

- A migração transacional SQLite v4 acrescenta device_preferences.body, exercise_muscles e xp_transactions. O histórico recebe localDate pelo fuso do aparelho na migração. Os lançamentos antigos são preservados pela regra v1, sem conceder novos bônus retroativos. A regra v2 usa chave única por proprietário e evento. O encerramento e a pontuação são atômicos. Os fechamentos semanais ficam em journey_records como setting.
- Os dados permanecem locais. As restrições evitam duplicação por toque ou reabertura, sem garantir proteção contra alteração externa do relógio ou do SQLite. Não abrir a base atualizada com uma versão antiga. Reiniciar a demonstração apaga os dados locais dessa demonstração.
- Node 24.24.0, ESLint, TypeScript, 36 testes Node e 6 Jest aprovados. A suíte inclui migração simulada de v3, preservação de histórico, fotos e sessão ativa, reversão em falha, duplicatas, revisão, semana, calendário, mapa, preferências e navegação. Exportação Android Hermes concluída.
- A validação física no Android, TalkBack, alertas em segundo plano e a instalação de APK continuam pendentes. Ver [roteiro de teste](STRENGTH.md). Manter a revisão em rascunho até validar. A 0.4 estava fora do escopo desta entrega.

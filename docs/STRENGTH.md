# KYNEX — Strength (0.2 a 0.3.2)

> **Acesso atual:** [KYNEX 0.4 no navegador](https://kynex-04.snowypause64.chatgpt.site/). Consulte [PWA 0.4](PWA_0.4.md) para o fluxo atual, limites e validação. As instruções e resultados abaixo registram a versão anterior; não exigem Expo Go para testar a PWA.

> [Master 0.3.2 update](MASTER_0.3.2.md) takes precedence for schema 6, activity photos, planning, protected days and rewards. Earlier test reports describe their respective snapshots.

> The [0.3.2 fixes](RELEASE_0.3.2.md#b-bug-fixes) supersede earlier timer and display rules. Blank rest defaults to 60 seconds. Enter 0 to disable automatic rest. [Personal](PERSONAL.md) uses the same templates, previews and execution engine.

O [guia histórico para Codespaces e Expo Go](RELEASE_0.3.3.md) permite começar pelo celular. O usuário aprovou o teste básico de interface da 0.1 em um Samsung Galaxy S24 Ultra. Essa validação antecede as mudanças de Strength.

## Roteiro de teste pelo Android

Use dados fictícios no modo de demonstração.

1. Abra Atividades. A lista de fichas começa vazia. Em Biblioteca, busque “supino”, filtre equipamento e grupo muscular, expanda um resultado e alterne entre imagem e GIF. Teste também o cadastro de exercício personalizado.
2. Em Fichas, crie uma ficha e dê um nome. Em Adicionar exercício, toque no cartão, escolha Adicionar à ficha e repita com outro exercício. No editor, use Subir e Descer para alterar a ordem. Cada exercício aparece uma vez por ficha, com várias séries possíveis.
3. Selecione o método de registro. Tradicional, Drop Set, 3/7, Bi-set, Pirâmide e Personalizado são rótulos de registro manual. Descreva as etapas e, no Bi-set, o exercício associado. Configure o descanso em segundos se desejar. A quantidade de séries é opcional. Nenhuma carga, repetição ou intensidade vem preenchida.
4. Salve e expanda a ficha. Teste duplicação, edição, arquivamento, restauração e cancelamento da exclusão. Uma ficha vazia pode ser salva e editada. Para começar uma sessão, inclua ao menos um exercício. Treino livre usa o editor sem salvar uma ficha.
5. Abra a prévia: verifique exercícios, séries, repetições planejadas e última carga. Somente Iniciar treino cria a sessão. Toque em Próxima série após registrar a execução; não é necessário preencher campos. O descanso configurado começa automaticamente; Pular descanso encerra a contagem sem aviso. Pausar congela a duração ativa e cancela o descanso. Retomar não recupera o descanso cancelado. Teste Desfazer e recarregue o projeto com a mesma conta para verificar a recuperação.
6. Ao finalizar, confira o resumo. Só séries confirmadas entram no histórico. Faça outro registro do mesmo exercício para ver as séries anteriores e comparar os pontos nos gráficos. A carga mostra o máximo informado por sessão e as repetições mostram a soma. O gráfico de repetições só soma sessões com todos os valores reais registrados. A carga geral do exercício é opcional e datada; a próxima prévia mostra a última carga registrada. Valores em branco não viram carga zero.
7. Exclua a ficha após confirmar e verifique se a sessão concluída continua em Histórico. Para testar o uso local, desligue os dados depois de abrir o app e volte a ativá-los antes de recarregar o bundle pelo túnel.

## Dados e privacidade

- A migração SQLite 2 acrescenta strength_records ao banco de perfil. A consulta separa o proprietário, o tipo, o identificador e a revisão. Uma edição cria nova versão da ficha. As sessões guardam uma cópia dos exercícios e métodos, independente da ficha original.
- Cada conta mantém uma sessão em andamento por instalação. A gravação acontece a cada alteração da sessão. A conclusão remove a sessão aberta e insere o histórico na mesma transação. A ficha em edição precisa ser salva explicitamente. O cronômetro usa o horário de término e compensa as pausas.
- Os registros de força são locais. No app nativo, sair remove as credenciais e mantém os treinos associados à conta no aparelho. Na demonstração, reiniciar apaga perfil, preferências, fichas, exercícios personalizados e sessões de teste. Limpar o armazenamento do Expo Go ou trocar de instalação pode apagar o histórico. Não há backup remoto de treinos na 0.2.
- O catálogo inicial inclui 29 exercícios em português. Os 14 ilustrados usam 28 quadros com licença verificada e reprodução opcional. Consulte o [manifesto de mídia](MIDIAS.md). Os demais têm descrição textual. As alternativas são filtradas por grupo muscular, sem prescrição.
- A nova dependência expo-image 58.0.19 está na matriz do SDK 58. O aplicativo não consulta fontes de exercícios em tempo de execução. O túnel requer conectividade; o modo ngrok permite demonstração sem login Expo quando disponível. A demonstração não usa Supabase.

## Verificações históricas da 0.2

- Antes da integração do PR 1 passaram o lint, o TypeScript e os 12 testes da Foundation.
- Na 0.2 passaram npm ci, npm run lint, npm run typecheck e npm test com 16 casos Node e 4 de interface. A suíte usa SQLite do Node e adaptadores para os módulos nativos. Inclui migração, separação de contas, falha transacional, recuperação, cronômetro, pesquisa, sessão, resumo e gráfico.
- A repetição local da integração da Foundation com Auth, Mailpit, PostgREST e PostgreSQL embarcado passou, incluindo 8 verificações pgTAP de acesso ao perfil. O npm audit indicou zero vulnerabilidades conhecidas. Persistem avisos de descontinuação em ferramentas e de detecção de módulos pelo Node.
- Expo install --check, Expo Doctor (20/20) e a exportação Android Hermes passaram. A abertura em Codespaces com a conta Expo do usuário e o teste físico da 0.2 ainda estão pendentes. Conferir especialmente reprodução dos GIFs, teclado, bloqueio da tela e restauração no Android.

## Verificação da 0.3.2 com dados fictícios

1. Configure uma ficha de teste com mínimo 2 e planejado 3. O editor deve recusar mínimo maior que o planejado. Confira também uma ficha sem metas.
2. Registre uma série e encerre o exercício antecipadamente. A sessão parcial permanece no histórico e no mapa. Sem outro exercício válido, deve aparecer como parcial na Agenda e não contar para a ofensiva ou o XP diário.
3. Em outra sessão, confira os estados Válido, Concluído e Adicional. Depois do planejado, apenas o botão secundário registra uma série adicional. Desfaça e verifique o retorno ao planejado.
4. Salve uma carga com vírgula, consulte o histórico e abra a prévia da mesma ficha. Compare a última carga com o maior valor da sessão. Repita com valor menor e sem carga. Nenhum dos casos desconta XP.
5. Saia e reabra durante o treino. Confira o exercício, as séries concluídas, o descanso e o esforço registrado. Finalize e compare Agenda, Início, Histórico e Progressão. Confira fotos antigas, temas, leitor de tela e uso offline em aparelho Android.

## Alert recovery and summaries

The visible timer and notification observer use the same deadline derived from the persisted running state, with the older absolute timestamp as a fallback. Permission and queue inspections are bounded by three seconds or the remaining time, whichever is shorter. A request that was never dispatched can fall back to direct foreground feedback. An uncertain native dispatch must not trigger a duplicate. The device may suppress delivery.

The same completed-log filter determines counts, compact summaries and repetition totals. A malformed or missing repetition value leaves the total unknown. Plans and unchecked sets are never used to infer repetitions.

## Complemento 0.6A

O catálogo passou de 43 para 53 IDs estáveis, incluindo uma duplicata histórica oculta na seleção. As 14 demonstrações licenciadas permanecem disponíveis, com mapa anatômico original nos exercícios sem GIF. Fichas dispõem de histórico de versões, importação com prévia e exportação JSON. Notas do treino e de cada exercício passam a acompanhar os registros privados. A substituição durante o treino preserva séries já realizadas no exercício original e mantém o descanso ativo. Consulte [a revisão dos módulos 08/09](releases/0.6A/WORKOUT_LIBRARY_REVIEW.md).

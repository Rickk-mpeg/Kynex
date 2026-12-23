# KYNEX 0.3 — Journey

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
Extraia o ZIP inteiro em uma pasta curta (por exemplo C:\Kynex). Com Node.js 24 no Windows, abra INICIAR-KYNEX.cmd na raiz. Mantenha a janela aberta e leia o QR pelo Expo Go compatível com SDK 58 na mesma rede privada. A primeira instalação baixa as dependências. O modo demonstração usa SQLite local separado da conta real. Reiniciar a demonstração apaga também a agenda e as fotos locais.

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
- A 0.4 não foi iniciada. Social, IA e academias permanecem reservados.

### Resultado automatizado da 0.3.1

Executado em Node.js 24.24.0: ESLint e TypeScript aprovados; 22 testes Node e 6 testes Jest Android aprovados (28/28). As verificações de alertas simulam APIs nativas, mantendo o banco SQLite e o coordenador de sessão reais no teste. Os módulos expo-audio e expo-notifications correspondem às versões listadas na matriz local do SDK 58. Não equivale a validação física ou APK assinado.
Exportação Android Hermes executada com sucesso; bundle e áudio local incluídos (dist não versionado).

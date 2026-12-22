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

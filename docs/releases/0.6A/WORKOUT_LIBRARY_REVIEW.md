# Revisão de musculação, fichas e biblioteca — módulos 08 e 09

## Evidências por requisito

| ID | Alteração e evidência | Situação |
|---|---|---|
| R37 | Sessão única, transação de conclusão e retomada já existentes. Callback de série agora também confere ID do exercício para rejeitar toque atrasado após substituição. Testes de sessão, rollback, descanso e deduplicação. | Testado localmente |
| R38 | Duplicação existente usa novo UUID, remove vínculos do plano e não substitui original. Teste de repositório. | Existente/testado |
| R39 | Editor existente reordena com controles subir/descer, sem mudar identidade ou séries. | Existente; regressão de UI na suíte geral |
| R40 | Substituição de alternativa compatível do mesmo movimento em sessão ativa, antes/entre séries, preserva séries confirmadas, nota, exercício original e descanso. Respeita exclusões e evita duplicar exercício. Limitações: método tradicional e alternativa já conhecida, sem protocolo personalizado. | Testado localmente |
| R41 | Nota privada do exercício (1000 caracteres), inclusive após fechar o exercício dentro da sessão, visível no histórico. | Testado localmente |
| R42 | Nota privada do treino (1000 caracteres), armazenada com o registro e visível no histórico. | Testado localmente |
| R43 | Histórico das versões exposto nas fichas, consulta por titular e ID, ordem decrescente; teste de isolamento e versões. | Testado localmente |
| R44 | Pesquisa com normalização, acentos, aliases, termos combinados, grupo muscular e equipamento. | Testado localmente |
| R45 | Dez novas entradas originais de catálogo; 43 → 53 IDs preservados, 42 → 52 nomes selecionáveis após ocultar duplicata do cabo. Sem alterar referências existentes. | Testado localmente |
| R46 | 14 GIFs existentes licenciados, mapa anatômico original para os demais exercícios conhecidos; nenhum arquivo de terceiros acrescentado. | Parcial: todas as entradas têm visual, mas 39 ainda não têm demonstração específica de movimento licenciada |
| R47 | Cópias JSON versionadas com prévia, validação estrita, limite, novo UUID e separação privada/compartilhável. Web baixa arquivo, lê arquivo ou recebe JSON colado. Cópia particular preserva descrição de exercício personalizado com novo identificador dentro da ficha. | Testado localmente; homologação PWA/dispositivos pendente |

A nota é parte de um registro privado de treino, não do contrato de compartilhamento nem de uma publicação. Ela segue as escolhas existentes de backup privado e sincronização. Não há novo serviço, dependência ou migração. O plano continua dependente de escolhas do usuário. Nenhuma meta ou prescrição adicional foi criada.

## Contrato de ficha

A cópia compartilhável `kynex-ficha` v1 permite somente `format`, `version`, `name`, `entries`. Cada entrada carrega `exerciseId`, `method`, `sets`, `minimum`, `plannedReps`, `plannedSeconds`, `rest`. Os métodos e IDs são reconhecidos localmente; valores estruturados respeitam o limite do editor. A validação rejeita desconhecidos, duplicatas, campos extras, números incompatíveis e tamanho maior que 64 mil caracteres. Os identificadores do proprietário, ficha, agenda e plano, as anotações, fotos, histórico e séries realizadas nunca entram nesse contrato. O nome da ficha é escolhido pelo usuário e deve ser conferido antes do envio. O compartilhamento social precisa respeitar amizade, consentimento, bloqueio e autorização de servidor.

A cópia privada `kynex-ficha-local` v1 inclui protocolo do método e pode incluir descrição portátil de exercício personalizado com novo ID restrito à ficha importada. Não altera a biblioteca pessoal, vínculos antigos ou históricos. A importação sempre cria uma nova ficha após revisão explícita. Isso possibilita duplicar a cópia intencionalmente; restauração global e deduplicação de backups seguem o mecanismo de dados privados existente.

## Catálogo, licença e custo

- A base tinha 43 IDs e 14 GIFs licenciados, aproximadamente 417 KiB no JSON, com créditos e fontes em [MIDIAS.md](../../MIDIAS.md).
- As dez entradas novas têm IDs estáveis, descrição original, movimento, grupo e equipamento factuais. Entradas novas ficam disponíveis para registro manual, fora da geração automática de planos do Personal. As 43 entradas anteriores preservam seus critérios e IDs. As respectivas atribuições permanecem intocadas.
- A duplicata histórica `biceps_cable` foi ocultada da seleção de biblioteca, com ID mantido para fichas, planos e registros antigos.
- GIFs mantêm reprodução opt-in. O mapa de grupo anatômico do próprio KYNEX é exibido quando não existe GIF. É um visual estático de referência, identificado como tal. Não representa o movimento.
- A demonstração específica de movimento ainda falta para 39 IDs. As imagens externas precisam de procedência, licença e correspondência exatas por item antes de redistribuição.
- Nenhuma mídia externa nova ou chamada a catálogo externo foi adicionada. O tamanho de media.json não mudou e o mapa reaproveita componente vetorial já incluído.
- O fallback de mapa não é uma avaliação do corpo do usuário e usa silhueta neutra.

## Regressões

- `node --test --test-isolation=none apps/mobile/tests/strength.test.mjs`: 15 testes aprovados.
- `npm run typecheck` e `npm run lint`: aprovados no checkout isolado durante a implementação. Ver relatório integrado para o SHA final.
- Suíte Node completa no checkout isolado: 181/181 após adicionar metadados dos dez exercícios manuais e atualizar a contagem esperada, preservando as verificações de anatomia e planos anteriores.
- Jest Android, `tests/templateTransfer.test.jsx`: 1/1 aprovado. Fluxo inteiro em demonstração, rejeição de JSON inválido, prévia sem escrita e confirmação, sem qualquer chamada à rede.
- A execução de regressão completa e o teste em dispositivos físicos ficam no módulo 12.

Nenhum dado, configuração, segredo ou versão publicados foi alterado nesta unidade.

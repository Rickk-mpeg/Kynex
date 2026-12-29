---
name: kynex-ponytail
description: Escolher a implementação suficiente mais simples para tarefas de código, correções, refatorações e decisões sobre dependências do KYNEX.
---

# Implementação enxuta no KYNEX

Aplique durante o planejamento e a revisão de mudanças de código. Leia AGENTS.md e os requisitos aprovados da versão corrente.

1. Identifique o requisito e seu critério de aceitação. Trace o fluxo afetado, incluindo chamadas, persistência, erros, testes e plataformas.
2. Procure funções e componentes existentes. Considere APIs nativas e bibliotecas já instaladas antes de criar utilitários ou adicionar pacotes.
3. Corrija a origem da falha no ponto compartilhado. Evite abstrações sem uso concreto e duplicação. Simplifique somente depois de entender os contratos.
4. Mantenha a entrega completa. Não retire requisitos aprovados, testes, acessibilidade, proteção de descanso, validação, RLS, autorização, isolamento de contas, compatibilidade de dados ou tratamento de falhas para encurtar o diff.
5. Use os testes existentes e cubra regressões da mudança. Para Auth, migrações, sincronização, segurança e publicação, siga todos os controles da release, inclusive testes negativos e limites.
6. Documente uma simplificação que tenha limite concreto, a evidência e quando será preciso revisá-la. Informe verificações pendentes.

Não altere o escopo dos 77 requisitos, o roadmap, o modelo selecionado ou permissões por conta desta skill. Não aplique a preferência por simplicidade como justificativa para reduzir a segurança ou interromper uma tarefa ainda autorizada.

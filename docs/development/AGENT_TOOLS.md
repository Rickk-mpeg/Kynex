# Auditoria de ferramentas para agentes de desenvolvimento

29/12/2026. Base revisada: feature/foundation-lock-0.6a, commit 89a8ec37e78ec9c75caf5cd1cc02610aa4d04667. Produção consultada: 0.5.8-rc.1, build b1c5c2a1ec20.

Objetivo: melhorar a engenharia e a documentação do KYNEX, sem incorporar IA ao aplicativo, criar infraestrutura, comprar serviços ou modificar a versão. A pesquisa verifica documentação e licenças declaradas pelos projetos. Não constitui auditoria integral dos binários, dependências ou serviços remotos. Nenhum instalador externo, MCP ou código de terceiros foi executado.

## Origem, licença e decisões

| Ferramenta | Fonte primária e licença | Resultado |
|---|---|---|
| Ponytail | [DietrichGebert/ponytail](https://github.com/DietrichGebert/ponytail), [MIT](https://github.com/DietrichGebert/ponytail/blob/main/LICENSE) | Integrada como kynex-ponytail, orientação própria em pt-BR. O modo de simplicidade extrema não deve retirar escopo, testes ou segurança aprovados. A edição da suíte Ponytail já estava disponível ao agente nesta sessão. Usar a origem canônica para avaliar futuras atualizações. |
| Unslop | [cursor/plugins/pstack](https://github.com/cursor/plugins/tree/main/pstack), [MIT de Lauren Tan](https://github.com/cursor/plugins/blob/main/pstack/LICENSE) | Integrada como kynex-unslop. A versão pstack já estava disponível nesta sessão. Revisão de clareza técnica, sem substituir evidências ou exigir a remoção de pontuação necessária. |
| Humanizer | [blader/humanizer](https://github.com/blader/humanizer), [MIT de Siqi Chen](https://github.com/blader/humanizer/blob/main/LICENSE) | Integrada como kynex-humanizer para voz e leitura em pt-BR. O upstream tem foco em padrões de escrita em inglês. Revisão editorial, sem falsificar autoria ou apagar ressalvas. |
| Agent Reach | [Panniantong/Agent-Reach](https://github.com/Panniantong/Agent-Reach), [MIT](https://github.com/Panniantong/Agent-Reach/blob/main/LICENSE) | Avaliado, instalação adiada. A integração de pesquisa pode instalar dependências e usar sessões autenticadas do navegador. Para pesquisa pública do KYNEX, as ferramentas atuais são suficientes. |
| OpenSky | [yawarabbassss/OpenSky](https://github.com/yawarabbassss/OpenSky), [MIT de Yawar Abbas](https://github.com/yawarabbassss/OpenSky/blob/main/LICENSE) | Avaliado, instalação adiada. Identificação feita pela descrição do agente desktop para automação com modelos locais. Confirmar se é o mesmo projeto pretendido se houver outra URL. Licença consultada diretamente; nenhuma redistribuição ou execução nesta etapa. |
| ntfy | [binwiederhier/ntfy](https://github.com/binwiederhier/ntfy), dupla licença Apache-2.0/GPL-2.0 declarada no README | Avaliado, nenhum canal ativado. Pode avisar o operador sobre a automação local. Não integra a PWA nem substitui suas notificações. O serviço hospedado tem condições e limites próprios. |

Os três SKILL.md são instruções novas específicas do KYNEX, inspiradas nos objetivos documentados dos projetos. Não são cópias, forks ou instalações dos pacotes originais. As fontes/licenças acima se referem aos projetos consultados. Nenhum trecho substancial de implementação ou documentação externa foi importado. Links para branches upstream são referências de pesquisa, não dependências nem versões fixadas; mudanças futuras exigem nova revisão.

## Compatibilidade

| Ferramenta | Codex no repositório | ChatGPT Work/web | Agentes locais (Ollama + orquestrador) |
|---|---|---|---|
| Três skills integradas | Descoberta por .agents/skills em versões compatíveis; também leitura explícita | Com acesso ao GitHub, pode ler AGENTS.md e os arquivos pertinentes. Ponytail e Unslop também foram disponibilizados nativamente nesta sessão. A biblioteca do repositório não instala plugins globais na conta. | Ler o SKILL.md pertinente como instrução de tarefa do agente; Ollama por si só não descobre skills nem executa ferramentas. |
| Agent Reach | CLI ou MCP, se ambiente suportar e integração for autorizada | Nenhum conector novo configurado; usar busca nativa de informação pública | Potencial uso via CLI/MCP com orquestrador e ambiente isolado, dependências e permissões verificadas. |
| OpenSky | MCP anunciado para Codex, depende do processo local e cliente de desktop | Sem ponte automática para o computador. Nenhuma conexão configurada. | Projeto anuncia Ollama/LM Studio, exige capacidade visual para automação de telas e compatibilidade da plataforma. Windows descrito como preview. |
| ntfy | API HTTP ou CLI em ambiente autorizado | Nenhum conector instalado ou envio realizado | Pode ser usado pelo supervisor local mediante endpoint HTTPS autenticado e política de envio. |

Referência OpenAI: [Build skills](https://learn.chatgpt.com/docs/build-skills). Skills de projeto são descobertas em .agents/skills; distribuição em plugin e descoberta por agentes locais são operações distintas. Não foi verificada a versão de Codex no PC do proprietário, nem a configuração real do orquestrador local.

## Uso no fluxo 0.6A

- Planejamento e revisão de implementação: ler .agents/skills/kynex-ponytail/SKILL.md. Usar os critérios existentes em MODEL_ROUTING e TASKS, sem alterar nível de raciocínio automaticamente.
- Redação e revisão de documentação técnica: .agents/skills/kynex-unslop/SKILL.md.
- Ajuda, textos públicos e suporte: .agents/skills/kynex-humanizer/SKILL.md.
- Em Codex compatível, as skills podem ser selecionadas individualmente pelo nome. Em agentes com outra estrutura, o supervisor pode incluir a instrução pertinente no contexto de cada tarefa sem duplicar as três sempre. A seleção não substitui AGENTS.md, checkpoints, validação ou revisão humana. Exemplo de tarefa: "Leia AGENTS.md, o checkpoint vigente e .agents/skills/kynex-ponytail/SKILL.md. Implemente somente o requisito autorizado e execute os testes pertinentes."

Nenhum download externo é necessário para usar as três adaptações. Não instalar scripts de terceiros no repositório nem adicionar dependências para acessar instruções Markdown.

## Avaliação de segurança e condições para testes futuros

**Agent Reach.** A [documentação em pt-BR](https://github.com/Panniantong/Agent-Reach/blob/main/docs/README_pt-BR.md) informa que integrações podem aproveitar cookies de sessão. O mantenedor alerta também para um pacote homônimo no PyPI. Não conceder acesso ao perfil principal do navegador, credenciais, dados privados ou contas de terceiros. Um eventual teste futuro deve limitar-se a leitura de fontes públicas, em processo separado e sem cookies, com dependências fixadas e examinadas. Respeitar termos, limites e permissões dos serviços.

**OpenSky.** A [documentação de referência](https://github.com/yawarabbassss/OpenSky/blob/main/docs/REFERENCE.md) anuncia captura de tela, comandos de mouse/teclado e integração MCP. A [política de segurança](https://github.com/yawarabbassss/OpenSky/blob/main/SECURITY.md) informa que a tela inteira pode ser enviada ao modelo escolhido por padrão. Um erro de autorização pode expor conteúdo privado, executar comandos externos ou afetar sessões de trabalho. Não habilitar acesso ao desktop, microfone, captura de tela ou provedores remotos neste PR. Caso aprovado no futuro, revisar segurança e licença do commit exato, avaliar dependências, usar máquina/perfil de teste sem segredos e testar interrupção e aprovação de ações, inicialmente sem realizar cliques reais. Modelos de API podem ter custo.

**ntfy.** A [documentação de configuração](https://docs.ntfy.sh/config/) descreve acesso aberto por padrão; [autenticação](https://docs.ntfy.sh/publish/) depende da configuração. Adivinhar um tópico público não é controle de acesso. Teste futuro deve utilizar destino HTTPS autorizado, acesso autenticado com permissões mínimas por tópico e conteúdo genérico (por exemplo, estado de um job descartável). Nunca enviar e-mail de usuário, informações de saúde, treino, mensagens, screenshots, tokens, URLs privadas, logs integrais ou conteúdo do repositório. A criação de servidor, contas, chaves e notificações não foi autorizada nesta etapa.

## Validação e manutenção

Critérios para esta mudança: três skills Markdown com frontmatter name/description e nomes distintos, referências locais válidas, documentação rastreável no AGENTS.md e README, diff sem alterações em código do aplicativo, dependências, CI, migrações, configuração ou release; varredura de segredos aprovada. A validação estrutural não mede a qualidade de respostas dos modelos nem garante economia de créditos. A eficácia deve ser observada nas próximas tarefas e nos testes existentes.

Para atualizar uma skill, comparar alterações da fonte legítima e revisar os efeitos no escopo e na segurança. Usar commit separado, sem atualização automática. Caso uma orientação provoque regressão, reverter somente o commit documental da skill por PR. Nenhuma alteração de banco, versão ou publicação é necessária.

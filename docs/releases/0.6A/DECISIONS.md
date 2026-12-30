# Decisões 0.6A

- D01: 0.5.9 renomeada 0.6A Foundation Lock; 0.6 oficial é UI/UX; 0.7/0.8 expansão, 0.9 Release Candidate e 1.0 lançamento. Manter escopos antigos para replanejamento, não apagar.
- D02: 77 requisitos aprovados; 12 prompts, checkpoints internos. GitHub como fonte de verdade, documentação em docs/releases/0.6A. Não implementar nesta preparação.
- D03: preservar infraestrutura R$ 0, Auth único, local-first, descanso, privacidade de menores, sem IA. Sem novo serviço, cobrança, alteração destrutiva, exposição de dados ou credenciais. Aprovação externa e jurídica não simulada.
- D04: modelo adaptativo autorizado pelo proprietário; alternar quando a plataforma efetivamente oferecer, caso contrário propor troca manual. Ver MODEL_ROUTING.
- D05: preservar os documentos históricos no caminho original para links e evidências; indexar por época; atalho INICIAR-KYNEX.cmd legado é redundante com npm run demo, removível e recuperável via Git; manter scripts celular/phone usados pelo package e testes. Revisar .gitignore para artefatos de QA e segredos locais.
- D06: produção 0.5.8-rc.1 no commit base verificado; documentação anterior 0.5.7 é histórica. Supabase, Google e aparelhos não foram homologados nesta preparação. PR de preparação não deve acionar produção; merge só coordenado com release posterior ou autorizado separadamente.
- D07: semver sugerido 0.6.0-alpha.N (exibição 0.6A), definir incremento no módulo 01; não alterar package/app.json agora.
- D08: Playwright e Lighthouse CI no 02, avaliar Maestro/Storybook; não instalados nesta preparação.

- D09. Candidata 0.6.0-alpha.1 reservada para a montagem de release. Até lá os manifests mantêm a versão de origem. Preservar a raiz PWA e publicar apresentação em /apresentacao/.
- D10. O painel do projeto correto é acessível apesar da recusa do conector. Não aplicar SQL na produção nesta etapa. Antes do módulo 12 exigir cópia recuperável, correspondência dos objetos, preflight, lote aditivo em transação, testes de autorização e revisão. Em falha antes do commit usar rollback. Depois, manter dados e corrigir aditivamente. Reverter o Worker ao último artefato compatível na mesma origem sem limpar IndexedDB.

- D11. Isolar as dependências de QA em qa/browser e rodar em build sem configuração Supabase/Social; relatório Lighthouse no filesystem e artifacts privados por 3 dias. Chrome local alternativo só para ambiente de teste, não dependência do aplicativo. Guardar orçamento inicial de páginas estáticas; aumentar cobertura em 03/04/05/06/10; adiar Maestro ao APK e Storybook ao design system aprovado.

- D12. Páginas públicas estáticas /apresentacao/, /suporte/, /status/; preservar / como PWA e callbacks. Canonical público e noindex na shell, sitemap só de páginas públicas, metadados de compartilhamento genéricos sem informações de conta. Status consulta release.json com cache-busting e sem credenciais; não representa monitoramento de Auth, Google ou SMTP. Não contratar monitor, domínio ou infraestrutura. R04 externo documentado, sem alterar OAuth.

- D13. Privacidade e termos da candidata têm marcador de minuta; não inferir identificação formal do controlador/encarregado, bases jurídicas, eficácia de transferências, retenção ou conformidade do ECA Digital. Gate final e CI main rejeitam a minuta; manter PR draft. Revisar após 05/06/10/11, proteção de menores e aprovação do responsável. Não introduzir coleta de documentos/idade nem ampliar público neste incremento.

- D14. R13 permite encerrar outras sessões por token do titular verificado e confirmação, sem inventar lista de dispositivos nem invalidar JWT imediatamente. R14 amplia a exportação via migração aditiva e projeções explícitas da Community; não exportar denúncias, convites, segredos, conteúdo alheio ou sem acesso. Nenhuma escrita hospedada. A lista/revogação por dispositivo, volume JSON e obrigações de retenção exigem homologação. A unidade 05.1 é parcial; resolver Auth e contratos críticos antes de 06.

- D15. A alteração de e-mail parte de um titular conferido no servidor. Uma sessão temporária por senha, sem persistência nem renovação, isola o pedido do PKCE principal. O app não troca a sessão aberta pelo código de um link. A confirmação depende do servidor e a confirmação dupla é obrigatória no teste descartável. Não alterar a configuração hospedada sem revisão.
- D16. No banco descartável a CLI retornou SQLSTATE 25P01 no LOCK da instalação 20261228072000. Encapsular o arquivo de instalação em um bloco DO único para manter inventário e gatilhos na mesma transação. O esquema final e a regra de cota permanecem iguais. Não reaplicar em bancos existentes. Reconciliar versões já registradas antes de qualquer publicação.
- D17. Preservar o bloqueio da importação local já consumida ao excluir a conta, retirando o UUID do campo owner. Não liberar o espaço legado para outra conta. Não mudar cascatas nem destruir evidências de moderação sem decisão sobre retenção.

## 30/12 — candidata

SemVer 0.6.0-alpha.1 apenas no PR. Suporte usa e-mail institucional; fila de denúncias mostra metadados sem conversa, sem operador provisionado. Flag de formulário off por padrão e auditada. Sem serviço pago. Após revisão da fila, adicionados chamados voluntários limitados e exportáveis, com exclusão por cascata. Sessões: consulta de metadados e revogação oficial de outras sessões. 53 IDs de catálogo; 14 mídias licenciadas e fallback anatômico, sem redistribuição nova. Publicação aguarda schema, backup/cotas, revisão legal e homologação.

# Relatório da Foundation 0.1

> **Acesso atual:** [KYNEX 0.4 no navegador](https://kynex-04.snowypause64.chatgpt.site/). Consulte [PWA 0.4](PWA_0.4.md) para o fluxo atual, limites e validação. As instruções e resultados abaixo registram a versão anterior; não exigem Expo Go para testar a PWA.

## Entrega

A versão individual para Android usa Expo SDK 58.1.4, React Native 0.88.2, React 19.3.0, TypeScript 6.0.3 estrito e Supabase JS 2.121.0. O lockfile fixa as dependências. A resolução do React na raiz impede que o npm instale duas cópias em versões diferentes. A matriz segue o template estável encontrado durante a implementação.

- `apps/mobile/app` contém rotas de conta, perfil e as cinco abas. A navegação protege as áreas privadas até existir sessão e perfil.
- `apps/mobile/src/features/session.ts` serializa login, links PKCE, atualização do perfil e logout. O primeiro acesso exige conexão. A verificação remota ocorre ao entrar, voltar ao primeiro plano e recuperar a conexão.
- `apps/mobile/src/data` guarda o perfil mínimo, tema e estado de envio em SQLite. A sessão e os verificadores PKCE usam SecureStore. Na abertura offline, o proprietário registrado precisa coincidir com a sessão protegida. A expiração do token exige renovação para operações remotas.
- `supabase/migrations` contém a tabela privada de perfis. Na repetição do onboarding, prevalece o perfil já aceito pelo servidor. O app relê a linha após o envio. A preferência de tema pertence ao aparelho e à conta.
- `apps/mobile/src/ui` concentra os temas, a marca tipográfica, os estados de tela e os controles. A 0.1 não coleta fotos, medidas corporais, localização ou dados de saúde.

A pasta `docs/` substitui o arquivo vazio de mesmo nome e contém os 15 documentos originais. O [guia Android](ANDROID.md) descreve o ambiente e os testes. A execução não criou projeto hospedado, cobrança ou integração de IA.

## Resultado da auditoria da 0.1

A base passou nas verificações automatizadas abaixo. A condição de saída do roadmap permanece aberta até compilar o APK, instalar e testar a versão em Android. Consulte [execução, compilação e instalação](ANDROID.md).

### Conferência com o Developer Kit

| Documentos | Escopo verificado e decisão |
|---|---|
| AGENTS, README, PROMPTS, ROADMAP e PRODUCT_REQUIREMENTS | Android individual, português brasileiro, custo adicional zero. A revisão se limita à Foundation. O workspace contém o aplicativo, manifesto, lockfile e documentação. |
| ARCHITECTURE e DATABASE_SCHEMA | Workspaces npm, rotas e módulos separados. A 0.1 usa um app, um repositório SQLite com migração v1, estado de sessão e uma migração PostgreSQL para perfis. Pacotes compartilhados, fila genérica e outras tabelas fazem parte da proposta de evolução. |
| BUSINESS_RULES e USER_FLOWS | Conta obrigatória, confirmação, perfil mínimo e retorno offline por conta. A saída informa a perda de dados pendentes. Uma tentativa de envio interrompida preserva os dados até confirmação do servidor. |
| DESIGN_SYSTEM e SCREEN_MAP | Wordmark KYNEX, Lucide, tema automático e substituição local, saudação por horário, cinco abas e Perfil. Conteúdo vazio para Atividades e Agenda. Os fluxos de gravação e as permissões correspondentes pertencem a etapas futuras. |
| SECURITY_PRIVACY e TESTING | Credenciais protegidas com SecureStore, RLS por proprietário e backup Android desativado no manifesto principal. Testes de sessão, integração local e matriz de testes manuais no guia Android. |
| AI_PERSONAL, GAMIFICATION, RUNNING_COACH e HEALTH_INTEGRATIONS | Personal e Social continuam reservados. A auditoria não encontrou SDK de IA, coleta de saúde, GPS, pontuação, telemetria de uso, publicidade, assinatura ou integração de cobrança no aplicativo. |

### Correções e evidências

- **Dependências.** O primeiro levantamento registrou 17 alertas transitivos. A raiz fixa resoluções para plist 5.2.2, css-what 8.1.0, minimatch 11.0.21 nas linhas a partir de 7, glob 14.0.9 nas linhas a partir de 9 e parse5 8.1.1. O lockfile foi regenerado. O npm concluiu a instalação limpa e a auditoria final reportou zero vulnerabilidades conhecidas. Algumas resoluções ultrapassam a faixa original dos consumidores. Valide novamente a árvore, o prebuild, os testes e o bundle a cada atualização. ESLint 9 e alguns utilitários indiretos continuam emitindo avisos de descontinuação.
- **Tema e acessibilidade.** Os contornos dos campos tinham baixo contraste. Após o ajuste, o menor contraste medido entre contorno e superfície foi 3,44 para 1. O mínimo de texto ativo testado foi 6,71 para 1 no tema claro e 8,66 para 1 no escuro. O botão principal chegou a 6,89 para 1. A barra de abas ganhou altura para os alvos de toque e reserva espaço para a área segura. Em largura insuficiente para os rótulos ampliados, mantém os ícones e os nomes acessíveis.
- **Conta.** O formulário agora é desmontado na passagem para o onboarding. Ao sair nessa etapa, o próximo usuário encontra os campos vazios. Durante a busca inicial do perfil, a interface exibe o carregamento para evitar apresentar o onboarding a quem já o concluiu. A rejeição da sessão bloqueia a área privada e descarta a credencial armazenada.
- **Perfil e funcionamento offline.** A aplicação e o teste HTTP usam a mesma função de sincronização. Uma confirmação ausente ou de outro proprietário não encerra uma pendência. Uma consulta válida que indica a remoção de um perfil sincronizado descarta a cópia desatualizada e preserva o tema. Falhas de comunicação permitem novo envio.

### Verificações executadas

| Verificação | Resultado |
|---|---|
| `npm ci`, `npm ls --all`, `npm audit` | Instalação limpa, árvore válida e zero vulnerabilidades reportadas. Leitura e escrita de plist e compilação de seletor CSS exercitadas separadamente. |
| `npm run lint`, `npm run typecheck` | Aprovados, sem erros de TypeScript. |
| `npm test` | 9 testes Node aprovados, incluindo SQLite real do Node, transações, isolamento, validação de links, sessão, rede e contraste. 3 testes Jest com preset Android aprovados, incluindo a demonstração. |
| Expo Router com React Native Testing Library | Rotas privadas, entrada, onboarding offline, reinicialização do controlador, falha de envio, nova tentativa, cinco abas, seleção de tema e logout. SDKs nativos e rede substituídos por adaptadores de teste. |
| `apps/mobile/tests/auth.local.mjs` | Fluxo sintético com Supabase Auth 2.199.0, Mailpit 1.31.3, PostgREST 16.8 e PostgreSQL embarcado. Cadastro, confirmação PKCE, criação de perfil, reenvio idempotente, logout, novo login, leitura e troca de senha aprovados. |
| `supabase/tests/profiles.sql` | 8 de 8 verificações pgTAP aprovadas com duas contas e visitante. A migração foi executada antes da suíte. |
| Expo | `expo install --check` aprovado e 20 de 20 verificações do Expo Doctor aprovadas. Prebuild Android e exportação do bundle Hermes concluídos. |

### Limites da validação

O ambiente não comportou a imagem completa do PostgreSQL do Supabase na primeira entrega. A auditoria usou processos locais isolados, um encaminhador HTTP de teste e uma função local equivalente a `auth.uid()` para ler a identidade configurada no PostgreSQL. A instalação completa pelo CLI e o uso de serviço hospedado não foram validados. A auditoria não criou recursos pagos nem usou chaves de produção.

A tentativa com `npx expo run:android --no-install --no-bundler` parou por ausência de Android SDK e adb. Não há dispositivo USB nem emulador disponível. Faltam APK, instalação, execução dos links no Android, TalkBack, fontes ampliadas, inspeção visual, persistência com os módulos nativos e reabertura do processo em modo avião. A exportação de JavaScript não comprova esses itens.

O perfil em SQLite usa o isolamento privado do Android, sem criptografia adicional do banco. O logout offline remove o acesso local e não revoga a sessão no servidor. A revisão de criptografia antecede qualquer coleta futura de dados sensíveis. O Node sinalizou a detecção automática de módulos TypeScript durante os testes.

## Demonstração no Expo Go

O comando `npm run demo` inicia o Metro em rede local com o destino Expo Go. A verificação combina o modo de desenvolvimento com `isRunningInExpoGo()`. O código do app nativo continua exigindo autenticação. O Expo Go abre o onboarding com um perfil fictício em `kynex-demo.db`, usa as mesmas migrações SQLite e ignora o cliente remoto, as credenciais e os links de autenticação. Reiniciar a demonstração remove apenas o perfil de teste e suas preferências.

O catálogo do Expo indica Expo Go Android 58.0.7 para SDK 58. A matriz do SDK inclui expo-sqlite, expo-secure-store, expo-network, expo-crypto, react-native-svg, screens e safe-area-context nas versões usadas. O esquema kynex://auth pertence ao app instalado. O teste de interface verificou o banco separado, a restauração local, o tema, a reinicialização e a ausência de chamadas ao cliente Supabase. A abertura pelo QR Code no aparelho continua pendente.

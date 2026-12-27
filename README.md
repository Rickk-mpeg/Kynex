# KYNEX — Your way to be healthy

**Versão 0.4.0 · Beta pública para testes**

A branch de desenvolvimento Record inclui GPS, Agenda, histórico e Social em validação. Consulte o [relatório de implementação e QA](docs/RECORD.md) para reproduzir os testes. O link abaixo continua na beta publicada.

[**Abrir a KYNEX**](https://kynex-04.snowypause64.chatgpt.site/)

## Como acessar

A versão atual é uma PWA (Progressive Web App), um aplicativo web que pode ser aberto pelo navegador. O acesso não depende de computador ligado, Codespaces, Expo Go ou APK.

| Dispositivo | Como abrir ou instalar |
|---|---|
| Android | Abra o link no Chrome. No menu ⋮, procure **Instalar aplicativo** ou **Adicionar à tela inicial**, quando disponível. |
| iPhone | Abra o link no Safari. Use **Compartilhar → Adicionar à Tela de Início**. |
| Tablet ou computador | Abra o link no navegador. Se disponível, use a opção de instalação do navegador. |

No primeiro acesso, informe um apelido, escolha a aparência e, se quiser, a representação visual do mapa muscular. Toque em **Começar**.

É necessário carregar o app online pela primeira vez. O navegador pode oferecer acesso offline a funções locais após baixar os arquivos. O Social precisa de conexão. A instalação e a reabertura offline ainda requerem validação em aparelhos físicos. A hospedagem de testes utiliza infraestrutura gratuita, sem garantia de disponibilidade contínua.

## O que está disponível na 0.4

- **Início:** saudação, perfil, progressão, mapa muscular e ofensiva individual.
- **Atividades:** musculação, biblioteca, fichas, registro de séries, cronômetro de descanso, cargas opcionais e histórico.
- **Personal:** organização de treinos por regras locais, com edição e preferências. Sem IA.
- **Agenda:** treinos planejados, registro de atividades, fotos locais e proteções da ofensiva.
- **Social:** cadastro aberto por apelido, solicitações de amizade, mensagens privadas, ofensivas em dupla, bloqueio e denúncia.

## Social — como usar com seus amigos

1. Abra a aba **Social** e escolha **Criar meu acesso**. Não é necessário convite ou aprovação da equipe.
2. Copie e guarde sua **chave privada** em um gerenciador de senhas. Ela permite entrar no mesmo perfil Social em outro navegador ou aparelho. Não a envie a ninguém.
3. Em **Adicionar amigos**, copie o seu **código de amizade** ou cole o de uma pessoa conhecida e envie o pedido.
4. Após o aceite, abra a conversa. Para criar uma ofensiva em dupla, envie a proposta e aguarde o aceite.
5. Cada participante confirma o dia, inclusive quando é dia de descanso. A sequência compartilhada conta quando ambos confirmam antes da meia-noite no horário de Brasília. Não interfere no XP nem na ofensiva individual.

O código de amizade serve apenas para enviar pedidos. A chave privada dá acesso à conta. Ainda não há recuperação por e-mail. As conversas exigem amizade aceita e não têm criptografia de ponta a ponta. É possível bloquear, denunciar ou excluir o perfil Social.

## Seus dados

- Fichas, histórico, fotos, preferências e XP individual ficam no armazenamento local do navegador. Não são sincronizados com o Supabase.
- O Social guarda apelido, amizades, mensagens e confirmações em um backend separado. Treinos e fotos não são enviados para ele.
- O acesso em outro aparelho com a chave privada recupera o perfil Social, mas não transfere seu histórico de treino.
- Evite aparelhos compartilhados. Limpar dados do site, usar navegação privada ou apagar o perfil local pode apagar seu histórico. Não há backup automático.
- Use apelidos e evite compartilhar dados pessoais e informações de saúde no Social. Esta é uma beta, com revisão jurídica, moderação e segurança ainda pendentes.

## Desenvolvimento

Código-fonte em `apps/mobile`, migrações do backend em `supabase/migrations` e documentação em `docs`. A branch de referência desta versão é `feature/kynex-0.4-foundation`, integrada à `main`.

Para reproduzir a PWA, use Node.js 24 e execute na raiz:

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run build:web
```

O resultado fica em `apps/mobile/dist/`. Para habilitar o Social em uma implantação de desenvolvimento, configure as variáveis públicas `EXPO_PUBLIC_SOCIAL_URL` e `EXPO_PUBLIC_SOCIAL_KEY` no ambiente de compilação, seguindo [o guia técnico da 0.4](docs/PWA_0.4.md). Nunca use chaves privadas, tokens pessoais ou credenciais de administração no cliente ou no Git.

O Expo Go e Codespaces permanecem como ferramentas opcionais de desenvolvimento. O fluxo anterior está arquivado na [documentação da 0.3.3](docs/RELEASE_0.3.3.md). APK nativo e sincronização de treinos não fazem parte deste piloto.

### Validação

Na entrega da 0.4, passaram 122 testes Node, 27 testes Jest, TypeScript, ESLint, build web e testes PostgreSQL do Social em transações revertidas. A publicação e o carregamento inicial no Chrome foram verificados. Ainda faltam testes físicos de instalação, uso offline, câmera, áudio, vibração e conversas em dois dispositivos.

## Documentação

| Documento | Conteúdo |
|---|---|
| [PWA 0.4](docs/PWA_0.4.md) | Build, hospedagem, Social, armazenamento e limites |
| [Roadmap](docs/ROADMAP.md) | Versões concluídas e próximos objetivos |
| [Requisitos](docs/PRODUCT_REQUIREMENTS.md) | Regras do produto e escopo |
| [Arquitetura](docs/ARCHITECTURE.md) | Camadas, plataformas e armazenamento |
| [Banco de dados](docs/DATABASE_SCHEMA.md) | Modelo e migrações |
| [Personal](docs/PERSONAL.md) | Organização local de fichas |
| [Musculação](docs/STRENGTH.md) | Execução, histórico, exercícios e cargas |
| [Ofensivas](docs/STREAKS.md) e [Gamificação](docs/GAMIFICATION.md) | Regras de continuidade e XP |
| [Segurança](docs/SECURITY_PRIVACY.md) e [Testes](docs/TESTING.md) | Privacidade e validação |
| [Mídias](docs/MIDIAS.md) | Licenças e atribuições existentes |
| [Android](docs/ANDROID.md) | Guia histórico de desenvolvimento nativo |
| [AGENTS.md](AGENTS.md) | Instruções permanentes de desenvolvimento |

Acesso ao piloto sem cobrança adicional no momento. Nenhum serviço pago deve ser ativado sem autorização. As próximas versões devem preservar dados existentes, manter a privacidade e passar por testes antes de publicação.

### O arquivo `.gitignore`

Ele informa ao Git quais arquivos locais não devem ser adicionados automaticamente ao repositório: dependências (`node_modules/`), caches (`.expo/`), builds (`dist/`, APK/AAB), cobertura de testes, arquivos de ambiente e chaves de assinatura, diretórios nativos gerados e temporários do Supabase. O exemplo `.env.example` pode ser versionado sem segredos. Os arquivos ignorados continuam funcionando no computador. Se um arquivo já foi enviado ao Git antes, ignorá-lo não apaga seu histórico. Revise também logs e arquivos de dados antes de fazer commits, mesmo que não estejam na lista de exclusão.

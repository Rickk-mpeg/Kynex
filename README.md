# KYNEX — Your way to be healthy

> **0.3.2 · SQLite v6** — [Changes, store and Android validation](docs/MASTER_0.3.2.md).

> **Previous 0.3.2 release candidate** — See the [release report](docs/RELEASE_0.3.2.md), [Android checks](docs/QA_0.3.2.md), [Personal](docs/PERSONAL.md) and [daily streaks](docs/STREAKS.md). Native validation is pending. Use a disposable demo profile for tests.

A [versão 0.3.2](docs/JOURNEY.md#032) integra séries, histórico de cargas, agenda, mapa muscular e extrato de XP. Em Início, abra **Ver progressão e extrato**. Em Meu perfil, escolha o desenho do mapa. A Foundation 0.1 continua disponível com conta, temas e modo de demonstração.

## Testar no Android usando apenas o celular

1. Abra o [Codespaces da branch 0.3](https://github.com/codespaces/new?repo=1506706989&ref=feature%2Fkynex-0.3.2-personal) no Chrome com a conta que tem acesso ao repositório privado. Confirme a branch `feature/kynex-0.3.2-personal`. Se necessário, ative **Site para computador** no Chrome.
2. Use uma máquina de 2 núcleos na cota gratuita da conta pessoal. Confira o saldo de computação e armazenamento em [Billing and licensing](https://github.com/settings/billing). Para manter custo zero, prossiga apenas com saldo gratuito e cobrança adicional bloqueada. O Codespace consome cota enquanto estiver ativo e armazenamento enquanto existir.
3. No editor web, abra **☰ → Terminal → New Terminal**. Execute na raiz do projeto, uma linha por vez.

```sh
nvm install 24
npm ci
npm run demo:tunnel:anonymous
```

A demonstração da KYNEX não exige login no Supabase. O script usa `expo start --go --tunnel ngrok`, com endereço temporário. Se o provedor estiver indisponível, tente novamente ou use o script `npm run demo:tunnel` com login Expo. A disponibilidade depende do provedor e da conta.

4. Copie o endereço completo `exp://…` ou `exps://…` exibido pelo Metro. No Expo Go do Android compatível com SDK 58, escolha **Enter URL manually** ou **Inserir URL manualmente**, cole e conecte. Procure a linha **Metro** abaixo do QR Code. Mantenha o Codespace aberto. Não publique a porta do Metro nem compartilhe a URL do túnel. O link permite carregar o código da demonstração.
5. Use um nome fictício e toque em **Iniciar demonstração**. Siga o [roteiro da Strength](docs/STRENGTH.md). O telefone precisa de rede para carregar o código. Após a abertura, o catálogo, os registros e o histórico usam os dados locais.
6. Ao terminar, pare o Metro no terminal com Ctrl+C e selecione **Stop codespace** no [painel do GitHub](https://github.com/codespaces). Exclua o ambiente quando não precisar mais dele para encerrar o uso de armazenamento. Para retomar em um Codespace existente e já configurado, use `nvm use 24` e `npm run demo:tunnel:anonymous` e copie o endereço atualizado.

## Alternativa com computador na mesma rede

Use um computador com Node.js 24 LTS (24.3 ou superior) e o celular na mesma rede Wi-Fi. Instale o [Expo Go para Android compatível com SDK 58](https://expo.dev/go?sdkVersion=58&platform=android&device=true). Na raiz desta branch, execute uma vez `npm ci`. Depois, sempre que quiser abrir a demonstração, execute o comando abaixo.

```sh
npm run demo
```

Mantenha o terminal aberto e leia o QR Code pelo Expo Go. Se aparecer uma mensagem de SDK incompatível, confira a versão do Expo Go no link acima. Se a conexão falhar, permita o Node na rede privada do computador e confira se a rede Wi-Fi permite comunicação entre os dispositivos.

1. Mantenha o nome fictício Alex ou escolha outro apelido de teste, selecione o tema e toque em **Iniciar demonstração**.
2. Explore as cinco abas e abra o perfil no canto superior do Início. Recarregue o projeto no Expo Go e confira o nome e tema salvos.
3. Use **Reiniciar demonstração** no perfil para apagar os dados de teste, inclusive fichas e histórico, e voltar ao início.

A demonstração usa SQLite local separado e dispensa e-mail, senha, arquivo de ambiente, Supabase, Docker, Android Studio e ADB. O Metro precisa estar acessível para carregar o projeto. O login real, os links de e-mail e a abertura independente do computador são verificações do app nativo.

## Documentação

- [Strength 0.2](docs/STRENGTH.md) e [licenças das mídias](docs/MIDIAS.md)
- [Instalação e testes no Android](docs/ANDROID.md)
- [Relatório da Foundation](docs/FOUNDATION.md)
- [Requisitos](docs/PRODUCT_REQUIREMENTS.md) e [roadmap](docs/ROADMAP.md)
- [Instruções para desenvolvimento](AGENTS.md)

O aplicativo fica em `apps/mobile`. As migrações PostgreSQL e os testes de isolamento ficam em `supabase`. Use a raiz deste repositório para instalar as dependências com `npm ci`.

A configuração padrão usa ferramentas locais gratuitas. Utilize apenas contas sintéticas no desenvolvimento. Não envie credenciais, arquivos de ambiente ou dados pessoais para o Git. Publicação, integração com serviços externos e avanço de fase exigem aprovação.

# KYNEX — Your way to be healthy

## KYNEX 0.3.3 · Testar no iPhone ou Android sem computador

1. Instale o [Expo Go no iPhone](https://apps.apple.com/br/app/expo-go/id982107779) ou [no Android](https://expo.dev/go?sdkVersion=58&platform=android&device=true). Use uma versão compatível com o SDK 58. Entre na sua conta Expo no aplicativo.
2. Abra [a 0.3.3 no GitHub Codespaces](https://github.com/codespaces/new?repo=1506706989&ref=feature%2Fkynex-0.3.3-ios) no Safari ou Chrome. Confirme a branch `feature/kynex-0.3.3-ios`. Se precisar, ative a versão para computador no navegador. Use apenas sua cota gratuita e confira [o saldo e os limites](https://github.com/settings/billing) antes de criar uma máquina de dois núcleos.
3. No editor, abra **☰ → Terminal → New Terminal** e execute na raiz do repositório.

```sh
npm run celular
```

4. Na primeira vez o comando prepara as dependências e, se necessário, abre o login oficial do Expo no terminal. **No iPhone, a conta do Expo Go e a exibida no terminal precisam ser a mesma**. A conta do GitHub pode ser diferente. Não coloque senha em comandos, no código ou no chat.
5. Aguarde o link HTTPS marcado **iPhone** ou **Android**. Toque nele ou copie para o navegador do próprio aparelho. Na página do Expo, escolha **Expo Go**, depois **Abrir**. Se o navegador embutido bloquear a abertura, use o Safari ou o Chrome externo. Você pode também procurar o servidor na tela inicial do Expo Go com a mesma conta.
6. Toque em **Iniciar demonstração**. Use dados fictícios. O perfil e o histórico são locais a cada instalação. O link não transfere o histórico entre os aparelhos. Mantenha o Codespace ativo. Não compartilhe o túnel nem torne a porta do Metro pública.
7. Ao terminar, pressione Ctrl+C e use **Stop codespace** no [painel do GitHub](https://github.com/codespaces). O armazenamento continua consumindo cota enquanto o Codespace existir. Reabra o mesmo ambiente e repita `npm run celular` para gerar novos links.

### Se a instalação falhar ou já existir um servidor

Se você já tem um Codespace da branch 0.3.3, encerre a execução anterior com Ctrl+C e atualize a branch com `git pull --ff-only` antes de executar `npm run celular`. O comando valida as dependências e refaz a instalação quando necessário. Se o npm retornar ENOTEMPTY, o script tenta novamente uma única vez. Uma segunda execução do mesmo script é bloqueada enquanto a primeira estiver instalando ou usando o Metro.

Não execute `npm ci` ou `npm install` manualmente em outro terminal enquanto o script estiver ativo. O script tenta detectar instalações manuais no mesmo checkout, mas comandos manuais não respeitam o bloqueio automaticamente. Se a instalação continuar falhando, encerre as instalações anteriores e confira o espaço disponível com `df -h .`. Execute `npm run celular` novamente. Não é necessário apagar o Codespace, a configuração ou os dados do aplicativo.

### Se a conta ou o link estiver errado

Encerre o Metro. Na pasta `apps/mobile`, confira `npx expo whoami`. Para trocar a conta, execute `npx expo logout` e `npx expo login --no-browser`. Volte à raiz com `cd ../..` e execute `npm run celular`. Confira a [orientação oficial para iPhone](https://docs.expo.dev/troubleshooting/expo-go-sign-in-required/). O túnel anônimo anterior continua disponível para Android via `npm run demo:tunnel:anonymous`. Não use o modo anônimo no iPhone.

Veja a [validação da 0.3.3](docs/RELEASE_0.3.3.md) e as [funcionalidades da 0.3.2](docs/MASTER_0.3.2.md).

## Alternativa com computador na mesma rede

Use um computador com Node.js 24 LTS (24.3 ou superior) e o celular na mesma rede Wi-Fi. Instale o [Expo Go para Android compatível com SDK 58](https://expo.dev/go?sdkVersion=58&platform=android&device=true). Na raiz desta branch, execute uma vez `npm ci`. Depois, sempre que quiser abrir a demonstração, execute o comando abaixo.

```sh
npm run demo
```

Mantenha o terminal aberto e leia o QR Code pelo Expo Go. Se aparecer uma mensagem de SDK incompatível, confira a versão do Expo Go no link acima. Se a conexão falhar, permita o Node na rede privada do computador e confira se a rede Wi-Fi permite comunicação entre os dispositivos.

1. Mantenha o nome fictício Alex ou escolha outro apelido de teste, selecione o tema e toque em **Iniciar demonstração**.
2. Explore as cinco abas e abra o perfil no canto superior do Início. Recarregue o projeto no Expo Go e confira o nome e tema salvos.
3. Use **Reiniciar demonstração** no perfil para apagar os dados de teste, inclusive fichas e histórico, e voltar ao início.

A demonstração usa SQLite local separado e dispensa conta KYNEX, arquivo de ambiente, Supabase, Docker, Android Studio e ADB. A autenticação do Expo Go é separada. O Metro precisa estar acessível para carregar o projeto. O login real, os links de e-mail e a abertura independente do computador são verificações do app nativo.

## Documentação

- [Strength 0.2](docs/STRENGTH.md) e [licenças das mídias](docs/MIDIAS.md)
- [Instalação e testes no Android](docs/ANDROID.md)
- [Relatório da Foundation](docs/FOUNDATION.md)
- [Requisitos](docs/PRODUCT_REQUIREMENTS.md) e [roadmap](docs/ROADMAP.md)
- [Instruções para desenvolvimento](AGENTS.md)

O aplicativo fica em `apps/mobile`. As migrações PostgreSQL e os testes de isolamento ficam em `supabase`. Use a raiz deste repositório para instalar as dependências com `npm ci`.

A configuração padrão usa ferramentas locais gratuitas. Utilize apenas contas sintéticas no desenvolvimento. Não envie credenciais, arquivos de ambiente ou dados pessoais para o Git. Publicação, integração com serviços externos e avanço de fase exigem aprovação.

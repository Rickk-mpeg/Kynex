# Executar e testar a Foundation 0.1

> **Acesso atual:** [KYNEX 0.4 no navegador](https://kynex-04.snowypause64.chatgpt.site/). Consulte [PWA 0.4](PWA_0.4.md) para o fluxo atual, limites e validação. As instruções e resultados abaixo registram a versão anterior; não exigem Expo Go para testar a PWA.

## Preparar a máquina

Use Node 24 LTS a partir de 24.3, npm 11, Git, JDK 17 ou 21 compatível com Gradle 9.4.1 e Android Studio. No SDK Manager instale Platform 37, Build-Tools 37.0.0, Platform-Tools e Command-line Tools. O projeto usa NDK 27.1.12297006. Instale-o se solicitado pelo Gradle. Defina `JAVA_HOME` e `ANDROID_HOME` e inclua `platform-tools` no PATH. Use um emulador Android recente ou um aparelho próprio com depuração USB autorizada.

Para autenticação local use Docker em execução e Supabase CLI 3.7.0. Reserve vários GB para imagens, Android SDK e caches. O caminho local dispensa contas de cobrança e serviços hospedados.

Na raiz do repositório, execute os comandos abaixo em um terminal. Os exemplos de cópia de arquivo usam Bash.

```sh
node --version
java -version
adb devices
npm ci
npx supabase@3.7.0 start
npx supabase@3.7.0 status
cp -n apps/mobile/.env.example apps/mobile/.env
```

Faça a cópia apenas na primeira configuração. O primeiro start aplica a migração de `profiles`. Em uma instância local já existente use `npx supabase@3.7.0 migration up`. Evite redefinir um banco com dados que deseja preservar.

Em `apps/mobile/.env`, preencha `EXPO_PUBLIC_SUPABASE_URL=http://127.0.0.1:54321` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY` com a chave pública local iniciada por `sb_publishable_`, exibida pelo CLI. Tudo com prefixo EXPO_PUBLIC pode ser lido no aplicativo. Nunca use uma chave secreta ou service role. Sem configuração, o app exibe um aviso na tela de conta. Reinicie o Metro após alterar o ambiente.

## Abrir no Android

Com um único dispositivo conectado, encaminhe as portas locais da API e do Mailpit. O navegador Android também precisa alcançar os links de confirmação gerados pelo servidor.

```sh
adb reverse tcp:54321 tcp:54321
adb reverse tcp:54324 tcp:54324
adb reverse tcp:8081 tcp:8081
npm run android
```

O Expo gera o projeto nativo e instala o build de desenvolvimento. Mantenha o Metro aberto. Nas próximas execuções use `npm start` e pressione `a`. Repita o encaminhamento se reconectar o USB. Se usar outra porta do Metro, ajuste o terceiro comando.

1. Toque em **Criar conta**. Use um endereço sintético como `teste1@example.com` e uma senha de teste com oito caracteres ou mais.
2. No navegador do **mesmo Android**, abra [Mailpit local](http://127.0.0.1:54324), abra a mensagem e siga o link. Aceite abrir o KYNEX. O aplicativo valida o retorno `kynex://auth` usando PKCE. O verificador fica no aparelho que iniciou a operação.
3. Informe o nome de exibição, escolha um tema e conclua. Confira a saudação e as cinco abas. Toque no ícone de perfil no Início para alterar a aparência ou sair.
4. Para recuperar o acesso, saia da conta, toque em **Esqueci minha senha** e siga o novo link no Mailpit. Defina outra senha e confirme a entrada. Se o link expirou, solicite outro no aparelho original.

HTTP local funciona somente em desenvolvimento. Se um projeto Supabase Free for autorizado posteriormente, use a URL HTTPS do projeto, a chave pública, a migração versionada, a confirmação de e-mail e a lista de redirecionamento com `kynex://auth`. Verifique as restrições de e-mail do plano antes de usar destinatários externos.

## Compilar o APK de depuração e instalar manualmente

Para separar compilação e instalação, use esta sequência como alternativa a `npm run android`. O ponto de partida é a raiz do repositório com as dependências e o ambiente já configurados. No terminal 1, em Bash, gere e compile o projeto e mantenha o Metro disponível.

```sh
cd apps/mobile
npx expo prebuild --platform android --no-install
cd android
./gradlew :app:assembleDebug
cd ..
npm start -- --port 8081
```

Em PowerShell, o comando na pasta `android` é `.\gradlew.bat :app:assembleDebug`. O APK de desenvolvimento usa a assinatura de depuração do Gradle. Ele carrega o JavaScript pelo Metro. A exportação Hermes sozinha não produz um instalador.

No terminal 2, a partir da raiz do repositório, confirme que apenas um aparelho aparece com o estado `device`. Para instalar e abrir, use os comandos abaixo.

```sh
adb devices
adb reverse tcp:54321 tcp:54321
adb reverse tcp:54324 tcp:54324
adb reverse tcp:8081 tcp:8081
adb install -r apps/mobile/android/app/build/outputs/apk/debug/app-debug.apk
adb shell am start -n app.kynex.mobile/.MainActivity
```

Para testar a reabertura offline, desligue Wi-Fi e dados móveis no aparelho, mantenha o USB e o Metro, e execute no terminal 2.

```sh
adb shell am force-stop app.kynex.mobile
adb shell am start -n app.kynex.mobile/.MainActivity
```

## Verificações automatizadas

Na raiz, execute os três primeiros comandos sem necessidade de servidor. Os dois últimos exigem o Supabase local e a configuração acima.

```sh
npm run lint
npm run typecheck
npm test
npm run test:auth
npx supabase@3.7.0 test db
```

O teste de conta usa somente portas locais, cria um usuário sintético por execução, captura mensagens no Mailpit e testa criação, reenvio e leitura do perfil pelo PostgREST. O teste SQL usa duas contas em uma transação revertida ao fim. Para conferir a compatibilidade e empacotar o JavaScript Android, use outro terminal na raiz.

```sh
cd apps/mobile
npx expo install --check
npx expo-doctor
npx expo export --platform android
```

A exportação gera o bundle Hermes. A instalação do app depende da compilação nativa pelo Gradle.

## Verificações manuais

- **Primeiro acesso**. Em uma instalação nova sem rede, confira a orientação de conexão. Reconecte e tente entrar. Teste senha incorreta e link reutilizado.
- **Persistência**. Depois de entrar, mantenha o Metro via USB, ative o modo avião, mude o tema, encerre o processo e reabra. Confira nome, tema e abas. Para o build de desenvolvimento, a conexão USB mantém o acesso ao bundle do Metro.
- **Envio pendente**. Desconecte a rede entre a autenticação e a conclusão do perfil. Confirme a indicação de pendência. Ao reconectar, confira que o aviso desaparece e existe apenas uma linha da conta em `profiles`. Teste **Sincronizar novamente** após falha. Simule também a saída com pendência e verifique a confirmação de descarte.
- **Privacidade**. Saia de A, entre como B e confira que nome e tema de A não aparecem. Desative a rede e saia de B. Após reiniciar, o app deve pedir autenticação.
- **Acessibilidade**. Com TalkBack e fonte ampliada, confira ordem de leitura, rótulos, foco do teclado, alvos de toque e contraste nos dois temas. Valide a navegação com o botão Voltar do Android.

Ao encerrar os testes, use `npx supabase@3.7.0 stop` na raiz. O CLI preserva os dados locais por padrão.

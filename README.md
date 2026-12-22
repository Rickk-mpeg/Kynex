# KYNEX — Your way to be healthy

A Foundation 0.1 é a primeira versão individual para Android, em português brasileiro. Inclui conta, perfil mínimo, tema, navegação e cache offline após autenticação. Atividades e Agenda têm estados vazios. Personal e Social estão reservados.

## Teste rápido no Expo Go para Android

Use um computador com Node.js 24 LTS (24.3 ou superior) e o celular na mesma rede Wi-Fi. Instale o [Expo Go para Android compatível com SDK 58](https://expo.dev/go?sdkVersion=58&platform=android&device=true). Na raiz desta branch, execute uma vez `npm ci`. Depois, sempre que quiser abrir a demonstração, execute o comando abaixo.

```sh
npm run demo
```

Mantenha o terminal aberto e leia o QR Code pelo Expo Go. Se aparecer uma mensagem de SDK incompatível, confira a versão do Expo Go no link acima. Se a conexão falhar, permita o Node na rede privada do computador e confira se a rede Wi-Fi permite comunicação entre os dispositivos.

1. Mantenha o nome fictício Alex ou escolha outro apelido de teste, selecione o tema e toque em **Iniciar demonstração**.
2. Explore as cinco abas e abra o perfil no canto superior do Início. Recarregue o projeto no Expo Go e confira o nome e tema salvos.
3. Use **Reiniciar demonstração** no perfil para apagar os dados de teste e voltar ao início.

A demonstração usa SQLite local separado e dispensa e-mail, senha, arquivo de ambiente, Supabase, Docker, Android Studio e ADB. O Metro precisa estar acessível para carregar o projeto. O login real, os links de e-mail e a abertura independente do computador são verificações do app nativo.

## Documentação

- [Instalação e testes no Android](docs/ANDROID.md)
- [Relatório da Foundation](docs/FOUNDATION.md)
- [Requisitos](docs/PRODUCT_REQUIREMENTS.md) e [roadmap](docs/ROADMAP.md)
- [Instruções para desenvolvimento](AGENTS.md)

O aplicativo fica em `apps/mobile`. As migrações PostgreSQL e os testes de isolamento ficam em `supabase`. Use a raiz deste repositório para instalar as dependências com `npm ci`.

A configuração padrão usa ferramentas locais gratuitas. Utilize apenas contas sintéticas no desenvolvimento. Não envie credenciais, arquivos de ambiente ou dados pessoais para o Git. Publicação, integração com serviços externos e avanço de fase exigem aprovação.

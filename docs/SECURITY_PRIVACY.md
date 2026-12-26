# Segurança e privacidade

## Estado atual da 0.4

A KYNEX está em beta pública. O perfil de treino fica no armazenamento local do navegador, enquanto o Social opcional usa um backend Supabase separado. Não são enviados treinos, fotos, medidas físicas, anotações de recuperação ou XP individual ao Social.

- O Social permite cadastro aberto por apelido. Não há diretório público de pessoas. A amizade depende do aceite; conversas e ofensivas em dupla exigem consentimento.
- A chave privada de acesso é gerada no navegador e validada no servidor por seu hash. O código de amizade é diferente e não autentica a pessoa. A chave privada deve permanecer secreta. Atualmente não há recuperação por e-mail, revogação individual de dispositivos nem sincronização dos treinos.
- As tabelas do Social têm RLS, acesso direto restrito e RPC com checagem de identidade e autorização. Há limites básicos de uso, deduplicação de envios, bloqueio e denúncia. As mensagens não têm criptografia de ponta a ponta. Moderação e revisão de denúncias ainda precisam de processo operacional.
- A exclusão do perfil Social é separada da exclusão dos registros locais. Evitar navegadores compartilhados e alertar sobre perda de dados ao limpar armazenamento. Não existe backup remoto automático dos treinos.
- Nunca incluir credenciais, tokens, chaves de serviço, dados pessoais ou de saúde em Git, logs e prompts. Variáveis `EXPO_PUBLIC_*` são públicas; apenas URL e chave publicável do Supabase podem entrar no bundle. O `.gitignore` não remove dados que já tenham sido versionados.

## Requisitos para evolução e lançamento

Minimização, transparência, controle de acesso, retenção explícita, exportação/exclusão e revisão jurídica brasileira, inclusive proteção de menores. A revisão e os documentos legais completos permanecem pendentes. Evitar compartilhar informações sensíveis. Antes de ampliar o Social, revisar mecanismos antiabuso, moderação, segurança das contas e recuperação de acesso. Testar isolamento entre pessoas, revogação e exclusão. Tratar saúde, fotos e localização como dados privados e não coletar localização fora de atividade explícita.

A autenticação nativa anterior e suas políticas de perfil são documentadas em [Android](ANDROID.md). A sincronização futura de informações de treino precisa de políticas de acesso por usuário, fila offline e testes de conflito. Não publicar dados privados, não introduzir serviços pagos e não declarar conformidade jurídica sem revisão apropriada.

Detalhes e limitações em [PWA 0.4](PWA_0.4.md).

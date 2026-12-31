# KYNEX — Your way to be healthy

**0.5.8-rc.1 — Community (beta publicada; homologação pendente)**

Produção verificada em 28/12/2026: 0.5.8-rc.1 (`b1c5c2a1ec20`). A publicação não comprova homologação completa. [Checkpoint e QA](docs/COMMUNITY_0.5.8.md) · [Ofensivas, grupos e avisos](docs/COMMUNITY_GUIA.md) · [Moderação](docs/MODERACAO.md).

[**Abrir KYNEX**](https://kynex.hcordeirobrito.workers.dev/) · [Política de Privacidade](https://kynex.hcordeirobrito.workers.dev/privacidade/) · [Termos de Uso](https://kynex.hcordeirobrito.workers.dev/termos/)

## Acesso

| Dispositivo | Como abrir ou instalar |
|---|---|
| Android | Abra o link no Chrome. Menu ⋮ → Instalar aplicativo ou Adicionar à tela inicial. |
| iPhone | Abra no Safari. Compartilhar → Adicionar à Tela de Início. |
| Tablet ou computador | Abra o endereço no navegador e use a instalação quando disponível. |

Entre com e-mail confirmado e senha ou Google. Use o mesmo e-mail confirmado para manter a identidade; a vinculação depende da verificação do Supabase. Escolha um usuário único e, se desejar, uma foto no perfil. Abra o Social para confirmar seu vínculo. Se usava a chave privada da 0.4, guarde-a e vincule-a antes de criar um novo perfil Social. O modo local é opcional. Permissões de localização e notificações podem ser puladas e revistas posteriormente.

## Funções

- Início, Agenda, histórico, fichas, registro de séries e cargas, cronômetro e recompensas.
- Personal com regras locais editáveis, sem IA. Respeite recuperação e descanso.
- Corrida, caminhada e pedal com GPS em primeiro plano ou registro manual sem rota.
- Social com amizades aceitas, conversa, foto, feed voluntário e ofensiva em dupla. Busca por usuário depende da opção de visibilidade.
- Sincronização privada optativa, com fila e conflito preservado, e recuperação de dados pelo perfil.

## Preservar dados

Em **Meu perfil → Backup e recuperação**, baixe uma cópia local antes de importar. Pause a sincronização, confira a prévia e confirme somente se os dados forem seus. Para transferir treinos antigos, use arquivo JSON compatível ou perfil local detectado; o arquivo remoto legado pode ser consultado na conta. O navegador não lê o armazenamento da antiga hospedagem ou de outro aplicativo. Não limpe os dados do site nem reinstale para atualizar.

Sincronização privada permite compartilhar o estado diário da dupla aceita. Fotos e rotas precisam de consentimento separado. Treinos privados nunca são publicados automaticamente. As conversas não têm criptografia de ponta a ponta. Proteja seus backups sem criptografia, suas senhas e os links de recuperação.

## Desenvolvimento e validação

Arquivos em `apps/mobile`, migrações em `supabase/migrations`. Node.js 24 e npm workspaces. Para demonstração local no Expo Go, `npm ci` e `npm run demo`; o antigo atalho Windows da 0.3 foi retirado. Usuários da PWA não precisam executar scripts.

```sh
npm ci
npm run typecheck
npm run lint
npm test
npm run test:ios
node scripts/test-db.mjs
npm run build:web
node scripts/check-release.mjs
```

Na 0.6A, consulte também [QA de navegador](qa/browser/README.md) (Playwright, Lighthouse CI, cenários locais e limites).

Para testar contas e comunidade, consulte a [instalação de QA descartável](docs/releases/0.6A/AUTH_REVIEW.md#reproduzir-a-instalação-de-teste). O CI usa Supabase local e Mailpit, cria contas de teste e exclui a conta sintética da suíte Auth. No ambiente web, forneça somente `EXPO_PUBLIC_SUPABASE_URL` e `EXPO_PUBLIC_SUPABASE_PUBLISHABLE_KEY`. Nunca inclua segredos no build ou Git. Cloudflare Workers publica a main após o build; validar `/release.json` e as rotas após cada implantação.

## Documentação

- [Skills e ferramentas de desenvolvimento](docs/development/AGENT_TOOLS.md) (uso no Codex e agentes locais)

- [Índice de documentação e histórico](docs/README.md)
- [0.6A — Foundation Lock: especificação e prompts](docs/releases/0.6A/README.md) (implementação na branch isolada; não publicada)

- [Roadmap](docs/ROADMAP.md)
- [Relatório 0.5.7 e procedimento de release](docs/STABILIZATION_0.5.7.md)
- [Requisitos](docs/PRODUCT_REQUIREMENTS.md), [Arquitetura](docs/ARCHITECTURE.md) e [Banco](docs/DATABASE_SCHEMA.md)
- [Ofensivas](docs/STREAKS.md), [Privacidade e segurança](docs/SECURITY_PRIVACY.md), [Testes](docs/TESTING.md)
- [Record 0.5](docs/RECORD.md) e [PWA 0.4](docs/PWA_0.4.md) (históricos)

A beta usa infraestrutura gratuita. A instalação física e as integrações externas precisam de validação real. Não ative serviços pagos nem prossiga para o próximo marco sem aprovação. O `.gitignore` mantém dependências, builds, ambientes e chaves de assinatura fora do Git; não remove segredos já versionados.

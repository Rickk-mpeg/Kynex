# Arquitetura KYNEX

## Implementação atual — 0.4

A PWA e o aplicativo nativo compartilham o projeto `apps/mobile`, Expo / React Native, Expo Router e TypeScript. A exportação web usa React Native Web e Metro. Componentes específicos por plataforma usam extensões como `.web.ts` e `.web.tsx`. O npm workspaces organiza as dependências.

- **Web:** `scripts/web.mjs` compila a PWA para `apps/mobile/dist`, com manifesto, ícones, páginas de entrada e service worker versionado. Hospedagem estática HTTPS independente do computador.
- **Treinos:** os repositórios e migrações locais de SQLite são reutilizados. Na web, SQL.js executa as transações e grava snapshots em IndexedDB. Web Locks impedem duas abas de escrever simultaneamente. No nativo permanece o SQLite do Expo.
- **Social:** cliente web isolado em `src/social/client.web.ts`. As migrações Supabase versionadas definem tabelas privadas, RLS e uma RPC com verificação de chave de sessão, amizade, consentimento e ações permitidas. O cadastro é aberto, sem convite prévio. O cliente recebe apenas dados do Social.
- **Privacidade:** o service worker armazena os arquivos estáticos do aplicativo, sem cache das respostas privadas do backend. Fichas, fotos, anotações e XP pessoal permanecem no armazenamento local. Não há sincronização de treinos entre instalações.

## Arquitetura futura

A futura sincronização poderá conectar serviços de domínio, repositórios locais, outbox e backend autenticado, com IDs estáveis, idempotência, retry, tombstones, gestão de conflitos e políticas por usuário. Isso depende de aprovação e testes de migração; não está implementado para treinos na 0.4.

GPS em segundo plano exige avaliação de Android nativo, permissões e consumo de bateria. A PWA está sujeita às restrições dos navegadores. Saúde manual, grupos e compartilhamento social, gamificação ampliada e APK têm fases próprias. IA, relógios, integrações automáticas de saúde e iOS nativo ficam para depois da 1.0.

## Catálogo e mídias

Reutilizar o catálogo existente e verificar individualmente licenças, fonte, autor, atribuição e exercício correspondente. wger, Free Exercise DB e Wikimedia Commons são candidatos para pesquisa futura, não fontes automaticamente autorizadas. A identidade offline dos exercícios deve ser preservada.

Veja [PWA 0.4](PWA_0.4.md), [banco](DATABASE_SCHEMA.md) e [roadmap](ROADMAP.md).

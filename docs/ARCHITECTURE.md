# Arquitetura KYNEX

## Implementação — 0.5.7

A PWA e o aplicativo nativo compartilham o projeto `apps/mobile`, Expo / React Native, Expo Router e TypeScript. A exportação web usa React Native Web e Metro. Componentes específicos por plataforma usam extensões como `.web.ts` e `.web.tsx`. O npm workspaces organiza as dependências.

- **Web:** `scripts/web.mjs` compila a PWA para `apps/mobile/dist`, com manifesto, ícones, páginas de entrada e service worker versionado. Hospedagem estática HTTPS independente do computador.
- **Treinos:** os repositórios e migrações locais de SQLite são reutilizados. Na web, SQL.js executa as transações e grava snapshots em IndexedDB. Web Locks impedem duas abas de escrever simultaneamente. No nativo permanece o SQLite do Expo.
- **Conta e Social:** Supabase Auth é a identidade canônica. O perfil local, usuário único e membro Social são vinculados pelo UUID autenticado. O membro legado conserva IDs e amizades ao comprovar a chave privada. Foto canônica de 48×48, leitura conforme amizade e cache local por conta.
- **Privacidade:** service worker só armazena arquivos públicos. Histórico, fichas e preferências locais usam dono. A sincronização opcional tem fila persistente, revisões e conflitos exportáveis. Fotos e rotas exigem autorizações separadas; a RPC da 0.5.7 filtra mídia no servidor antes de retornar a página.
- **Recuperação:** validação de backups kynex-7, prévia com contagens, cópia de dados locais e consulta ao arquivo remoto legado. Preservar fontes e reconhecer isolamento de origens.
- **GPS:** validação inicial antes de abrir gravação, alternativa manual sem pontos de rota, interrupções e permissões visíveis.

## Arquitetura futura

As funções atuais usam IDs estáveis, revisões e fila privada. A homologação em dispositivos e a revisão de políticas permanecem necessárias.

GPS em segundo plano exige avaliação de Android nativo, permissões e consumo de bateria. A PWA está sujeita às restrições dos navegadores. Saúde manual, grupos e compartilhamento social, gamificação ampliada e APK têm fases próprias. IA, relógios, integrações automáticas de saúde e iOS nativo ficam para depois da 1.0.

## Catálogo e mídias

Reutilizar o catálogo existente e verificar individualmente licenças, fonte, autor, atribuição e exercício correspondente. wger, Free Exercise DB e Wikimedia Commons são candidatos para pesquisa futura, não fontes automaticamente autorizadas. A identidade offline dos exercícios deve ser preservada.

Veja [PWA 0.4](PWA_0.4.md), [banco](DATABASE_SCHEMA.md) e [roadmap](ROADMAP.md).

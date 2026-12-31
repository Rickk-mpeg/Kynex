# 0.6A — Foundation Lock

Inicie por [MASTER_SPEC](MASTER_SPEC.md), [TASKS](TASKS.md), [CHECKPOINT](CHECKPOINT.md), [DECISIONS](DECISIONS.md), [MODEL_ROUTING](MODEL_ROUTING.md), [ARCHITECTURE](ARCHITECTURE.md) e [QA_REPORT](QA_REPORT.md).

| ID | Prompt | Modelo inicial |
|---|---|---|
| 01 | [Auditoria e arquitetura](prompts/01-audit.md) | 6.3 Astra High |
| 02 | [QA automatizado](prompts/02-qa.md) | 6.2 Sol High |
| 03 | [Landing, SEO e Google](prompts/03-institutional.md) | 6.2 Sol Medium |
| 04 | [LGPD, termos e privacidade](prompts/04-privacy.md) | 6.2 Sol High |
| 05 | [Autenticação e contas](prompts/05-identity.md) | 6.3 Astra High |
| 06 | [Social, mensagens e grupos](prompts/06-social.md) | 6.3 Astra High |
| 07 | [Ofensivas e gamificação](prompts/07-streaks.md) | 6.2 Sol High |
| 08 | [Musculação e fichas](prompts/08-workout.md) | 6.2 Sol Medium |
| 09 | [Biblioteca de exercícios e mídias](prompts/09-library.md) | 6.2 Sol Medium |
| 10 | [Sincronização, backup e PWA](prompts/10-sync-pwa.md) | 6.3 Astra High |
| 11 | [Administração, suporte e flags](prompts/11-management.md) | 6.2 Sol High |
| 12 | [Auditoria final e publicação](prompts/12-release.md) | 6.3 Astra High |

Prompt de início: Leia AGENTS.md e docs/releases/0.6A/MASTER_SPEC.md e todos os arquivos de controle. Execute prompts/01-audit.md na branch feature/foundation-lock-0.6a a partir do HEAD de chore/prepare-foundation-lock-0.6a (PR de preparação, conferir main atual antes). Audite e atualize checkpoints, avance por dependências conforme autorização e disponibilidade de modelos; preserve produção, R$ 0, dados e descanso; só publique no módulo 12 quando seguro. Não inicie redesign.

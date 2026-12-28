> Referência atual: [QA 0.5.7](STABILIZATION_0.5.7.md). Executar CI completa e scripts SQL em banco descartável, distinguir integração real, mocks e aparelhos físicos. Nunca testar usando dados reais de terceiros. Os relatórios abaixo documentam marcos históricos.

# Testes e critérios

> [0.4 web pilot](PWA_0.4.md) supersedes older platform and Social plans. Public PWA, local workouts and optional open Social registration. No APK or workout synchronization in this milestone.
Cada fase: lint, typecheck, testes unitários, integração quando disponível e build da plataforma em escopo. Para a 0.4, executar build web; APK não é requisito deste piloto. Registrar comandos, resultados reais e limitações. Não declarar teste de aparelho executado na nuvem sem evidência.
- Fundação: cadastro, verificação, login/logout, recuperação, estados offline, tema, navegação, RLS entre duas contas.
- Musculação: ficha vazia, CRUD, busca, métodos, versão histórica, arquivar/excluir, cronômetro após bloqueio, recuperação de sessão.
- Agenda/Jornada: recorrência, timezone, feriados, descanso, fotos, capa, duplicidade, XP idempotente, níveis, pausas, escudos.
- GPS: simulação de pontos, parciais, lacunas, pausa/retomada, permissão negada, encerramento e bateria em aparelho real.
- Saúde/Connect: consentimento/revogação, dados ausentes, duplicatas, widget, mídia e relógio real.
- Segurança: acesso cruzado negado, storage privado, ausência de segredos, exportação/exclusão, cache isolado, licenças de mídia.
- Acessibilidade: leitor de tela, contraste, fonte ampliada, toque, redução de movimento.
Aceitação: nenhum bug crítico de perda de dados ou privacidade, testes pertinentes aprovados, pendências documentadas. Testes com dados sintéticos; nunca usar dados reais de saúde no Codex.

## Validação da entrega 0.4

- `npm run typecheck` e `npm run lint`: aprovados.
- `npm test`: 122 testes Node e 27 testes Jest aprovados (149).
- `npm run build:web`: aprovado, com manifesto, ícones e entradas das dez rotas verificadas.
- `scripts/test-social.sql`: verificação PostgreSQL com contas sintéticas e rollback, cobrindo cadastro aberto, aceite, isolamento de conversa, deduplicação, bloqueio e check-in.
- Publicação: URL pública disponibilizada e carregamento inicial observado no Chrome.
- Pendente em aparelhos físicos: instalação Android/iOS, reabertura offline, câmera, som, vibração, recarga direta de rotas e duas pessoas conversando e confirmando a ofensiva.

Esta revisão documental não executa novamente testes de código. Os resultados acima se referem à entrega registrada da 0.4.

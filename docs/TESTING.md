# Testes e critérios

> [0.4 web pilot](PWA_0.4.md) supersedes older platform and Social plans. Public PWA, local workouts and optional open Social registration. No APK or workout synchronization in this milestone.
Cada fase: lint, typecheck, testes unitários, integração quando disponível, build Android quando ambiente suportar. Registrar comandos, resultados reais e limitações. Não declarar teste de aparelho executado na nuvem sem evidência.
- Fundação: cadastro, verificação, login/logout, recuperação, estados offline, tema, navegação, RLS entre duas contas.
- Musculação: ficha vazia, CRUD, busca, métodos, versão histórica, arquivar/excluir, cronômetro após bloqueio, recuperação de sessão.
- Agenda/Jornada: recorrência, timezone, feriados, descanso, fotos, capa, duplicidade, XP idempotente, níveis, pausas, escudos.
- GPS: simulação de pontos, parciais, lacunas, pausa/retomada, permissão negada, encerramento e bateria em aparelho real.
- Saúde/Connect: consentimento/revogação, dados ausentes, duplicatas, widget, mídia e relógio real.
- Segurança: acesso cruzado negado, storage privado, ausência de segredos, exportação/exclusão, cache isolado, licenças de mídia.
- Acessibilidade: leitor de tela, contraste, fonte ampliada, toque, redução de movimento.
Aceitação: nenhum bug crítico de perda de dados ou privacidade, testes pertinentes aprovados, pendências documentadas. Testes com dados sintéticos; nunca usar dados reais de saúde no Codex.

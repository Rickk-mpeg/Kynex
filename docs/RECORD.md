# KYNEX • Record | Candidata de desenvolvimento

## Auditoria e plano de execução

Base limpa 971088b, compartilhada por main e feature/kynex-0.4-foundation. A entrega pública 0.4 continua independente. Expo Router, React Native Web, TypeScript, SQLite nativo, SQL.js com snapshots IndexedDB e Web Locks. A conta local da PWA e o Social por chave são independentes. O nativo usa Supabase Auth. Há testes Node SQLite, Jest Expo, um script PostgreSQL e exportação web. O catálogo inclui mesa flexora deitada e 14 GIFs licenciados para 29 movimentos. A revisão do README e licenças de [OpenGYM](https://github.com/DuarteSantos8/openGym) inspirou a consulta por histórico e a separação de volume e recuperação. Nenhum código AGPL, dado ou mídia Gym Visual incorporado.

1. Personal, Agenda e força. Validar também no repositório, distinguir rascunho de perfil válido, ativar novas sugestões por padrão e testar com calendário real e versões imutáveis. Conferir ações destrutivas, séries, relógio e alertas.
2. src/activity, data e journey. Projeção comum sobre históricos especializados, sem recriar sessões de força. Migração aditiva. Uma transação de conclusão deve alimentar extrato e ofensiva uma vez. Testar interrupções e isolamento.
3. Atividades e Agenda. Capturar GPS em primeiro plano, mostrar segmentos privados sem enviar posições a um provedor de mapas, revisar antes de salvar e manter os dados ao trocar de aba. Validar métricas sintéticas e erros.
4. Catálogo e Personal. Expandir variações com metadados e miniaturas, identificar ausência de demonstração. Verificar cobertura e compatibilidade.
5. Social. Manter acesso legado, separar convites e conta das conversas, restringir novas leituras no servidor. Validar localmente antes de qualquer ativação externa.
6. Verificar formatação, tipos, lint, suítes, exportações, navegador e limites físicos. Revisar diferenças e registrar riscos.

Mantemos Expo para evitar duplicar o projeto nativo com Capacitor. Um renderizador de mapas por si só não forneceria tiles, gravação nem segundo plano. O custo de exportar todo o SQLite na web exige limitar escritas de GPS. Evitar vincular automaticamente o histórico de um navegador compartilhado a quem entrar no Social. Não migrar infraestrutura externa nesta branch.

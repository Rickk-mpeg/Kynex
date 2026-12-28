# Segurança e privacidade — 0.5.7

O perfil autenticado usa o UUID do Supabase Auth. A conta controla o identificador único, o avatar e o membro Social. A verificação de chave privada legada é feita no banco; uma chave não é vinculada por correspondência de nome. Dados locais ficam organizados por proprietário. Sair não apaga treinos pendentes.

- Sincronização particular exige ativação. A assinatura de RPC com consentimento da 0.5.7 bloqueia envio e recebimento de fotos e rotas desabilitados. A antiga assinatura continua disponível para compatibilidade dos clientes legados.
- Avatar opcional de baixa resolução, recodificado sem EXIF; amigos aceitos podem visualizar. Importação Google é iniciada pelo usuário.
- Feed optativo, visível a amigos aceitos; remoção e bloqueio limitam visualização. Fotos de conversa exigem amizade aceita. Não existe criptografia ponta a ponta.
- Não versionar tokens, dados reais de aplicação ou backups privados. A chave publicável não substitui RLS, autorização por usuário autenticado e restrições de RPC.
- A exclusão no app exige autenticação recente por senha, confirmações e preservação de cópias exportadas. Quem só usa Google pode recuperar/definir senha pelo e-mail verificado.
- Documentos públicos em [Privacidade](https://kynex.hcordeirobrito.workers.dev/privacidade/) e [Termos](https://kynex.hcordeirobrito.workers.dev/termos/). Contato kynex.app@gmail.com. A revisão jurídica e protocolos de atendimento/moderação para menores requerem validação humana.

Consultar evidências e limitações em [Estabilização 0.5.7](STABILIZATION_0.5.7.md). Para o modelo histórico de acesso via chave legada, ver [PWA 0.4](PWA_0.4.md).

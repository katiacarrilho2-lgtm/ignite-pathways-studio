# Campanha de Natal Multplick — implementação em revisão

Não publicar ou aplicar migrações em produção antes de testes e aprovação expressa.
Sem IA do Lovable. A campanha não é prova acadêmica, vestibular nem certificação.

## Requisitos
- Modalidades: técnico, EJA, graduação, pós-graduação. Catálogo participante deve ser aprovado e configurado.
- 20 questões, aprovação com 14 acertos. Redação registrada sem efeito na nota.
- 50% somente em cursos participantes conforme regulamento; boleto 25% independente e não cumulativo; Pix e cartão configuráveis.
- Sem botões de pagamento. Aprovado: confetes, palmas, contagem de 3 segundos, WhatsApp 5518996841902 com alternativa manual. Não aprovado: mensagem acolhedora, nenhum redirecionamento.
- Aceite obrigatório versionado e autorização comercial separada. UTM permitidos por lista explícita.
- Validação servidor, sem gabarito no bundle público. Cadastro incompleto deve ser registrado com segurança. Não permitir alterações da nota pelo cliente.
- Dados restritos: CPF, nascimento, prova, respostas e redação em tabela privada, não em notas do CRM. Banco de Leads deve receber apenas dados de contato autorizados e status via vínculo.
- Reaproveitar leads_bank e lead_bank_origins, preservar histórico e deduplicação, verificar regras multi-tenant e permissões no banco antes da integração.
- Regulamento, prazos de retenção, bases legais e tratamento de menores sujeitos a aprovação jurídica. Não habilitar captação real antes disso.

## Estado desta branch
Fundação de regras objetivas e testes unitários. Não há rota pública ativa, migração aplicada ou integração pronta. Testes de persistência, isolamento, concorrência, contagem regressiva e redirecionamento ainda necessários.

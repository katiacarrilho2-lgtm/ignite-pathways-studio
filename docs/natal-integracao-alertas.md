# Integração de alertas da campanha Natal

Inspeção: CampaignLeadAlert consulta crm_leads origem catalogo-competencia a cada 20s e toca buzina a cada 8s. Não inserir candidatos diretamente no CRM apenas para disparar som: preservar autorização de contato e isolamento por conta.
Reutilizar buzina em componente separado, montado no AdminLayout, consultando RPC administrativa exclusiva da matriz (is_network_master) que retorna somente metadados de avaliações finalizadas. Não retornar CPF, redação ou gabarito. Usar confirmação por evento e usuário, não cursor global de horário. Não modificar alerta existente.
O banco de avaliações acadêmicas exam_* requer auth.uid e matrícula/pedido pago; exam_finalizar pode emitir certificado em migração posterior. Não reutilizar essas tentativas para promoção pública. Criar armazenamento promocional isolado e correção server-side. Prova.tsx é stub em manutenção. Rota promocional separada, não substituir /prova/:token.
Validar em ambiente isolado: aprovado e reprovado disparam alerta uma vez por conclusão; tentativa incompleta não dispara; usuário não autorizado não recebe dados; áudio pode exigir gesto do usuário; sem publicação automática.

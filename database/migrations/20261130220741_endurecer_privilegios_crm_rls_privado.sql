revoke all privileges on table public.alunos,public.cursos,public.grupos_whatsapp,public.matriculas,public.pagamentos,public.participacoes_grupo,public.periodos_acesso,public.produtos,public.turmas,public.turmas_grupos_whatsapp,public.vw_acessos_proximos_vencimento,public.vw_acessos_vencidos,public.vw_matriculas_solicitadas,public.vw_pagamentos_pendentes,public.vw_remocoes_pendentes,public.vw_resumo_operacional from anon,authenticated;
alter table magika_private.auditoria_acessos enable row level security;
alter table magika_private.auditoria_preferencias_usuario enable row level security;
alter table magika_private.preferencias_usuario enable row level security;
alter table magika_private.solicitacoes_reinicio_bot enable row level security;

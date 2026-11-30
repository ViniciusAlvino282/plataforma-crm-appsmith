-- Migration aplicada ao Supabase em 2026-11-30 (UTC).
-- P0 - menor privilégio: TRUNCATE não é sujeito a RLS.
-- Restringe apenas TRUNCATE e TRIGGER de anon e authenticated.
-- Não altera políticas, dados, funções ou privilégios service_role.
REVOKE TRUNCATE, TRIGGER ON TABLE public.alunos FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.cursos FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.grupos_whatsapp FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.matriculas FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.pagamentos FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.participacoes_grupo FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.periodos_acesso FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.produtos FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.turmas FROM anon, authenticated;
REVOKE TRUNCATE, TRIGGER ON TABLE public.turmas_grupos_whatsapp FROM anon, authenticated;

-- Compatibilidade Magika CRM com sincronizacao automatica Appsmith.
-- O Appsmith pode enviar p_dados apesar de Q_Cursos_Salvar apontar para crm_curso_salvar_form_mvp.
-- Mantem a validacao/autorizacao centralizada na RPC protegida ja existente.
create or replace function public.crm_curso_salvar_form_mvp(p_dados jsonb)
returns uuid language sql security invoker set search_path = ''
as $function$
 select public.crm_curso_salvar_mvp(p_dados);
$function$;
revoke all on function public.crm_curso_salvar_form_mvp(jsonb) from public, anon;
grant execute on function public.crm_curso_salvar_form_mvp(jsonb) to authenticated;
notify pgrst, 'reload schema';

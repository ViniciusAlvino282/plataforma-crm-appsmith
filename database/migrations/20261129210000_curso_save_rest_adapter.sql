-- Magika CRM - adaptador REST do cadastro de cursos (PGRST202).
-- Mantem autenticacao, validacao e gravacao na RPC original.
-- Parametro textual explicito elimina divergencia de serializacao de jsonb aninhado.
create or replace function public.crm_curso_salvar_form_mvp(p_payload text)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare v_dados jsonb;
begin
 if p_payload is null or length(p_payload)>25000 then
   raise exception 'Payload de curso invalido';
 end if;
 begin
   v_dados:=p_payload::jsonb;
 exception when invalid_text_representation then
   raise exception 'JSON de curso invalido';
 end;
 if jsonb_typeof(v_dados) <> 'object' then
   raise exception 'Formato de dados invalido';
 end if;
 return public.crm_curso_salvar_mvp(v_dados);
end $$;
revoke all on function public.crm_curso_salvar_form_mvp(text) from public, anon;
grant execute on function public.crm_curso_salvar_form_mvp(text) to authenticated;
notify pgrst, 'reload schema';

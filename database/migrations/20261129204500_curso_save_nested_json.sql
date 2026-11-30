-- Magika CRM: suportar serializacao JSON duplicada pelo Appsmith REST.
-- A sessao permanece validada por crm_curso_salvar_mvp e nenhum dado e logado.
-- Desfaz a ambiguidade quando o corpo chega como JSON string de JSON string.
create or replace function public.crm_curso_salvar_form_mvp(jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_dados jsonb := $1;
  v_texto text;
  v_i integer;
begin
  if v_dados is null then raise exception 'Corpo de cadastro ausente'; end if;
  for v_i in 1..5 loop
    if jsonb_typeof(v_dados)='string' then
      v_texto:=v_dados #>> '{}';
      if length(v_texto)>25000 then raise exception 'Corpo muito grande'; end if;
      begin
        v_dados:=v_texto::jsonb;
      exception when others then
        raise exception 'JSON de cadastro invalido (camada %)',v_i;
      end;
    elsif jsonb_typeof(v_dados)='object' and v_dados ? 'p_dados' then
      v_dados:=v_dados->'p_dados';
    elsif jsonb_typeof(v_dados)='object' and v_dados ? 'p_payload' then
      v_dados:=v_dados->'p_payload';
    else
      exit;
    end if;
  end loop;
  if jsonb_typeof(v_dados)<>'object' or not (v_dados ? 'nome') then
    raise exception 'Cadastro sem objeto de curso valido (tipo %)',coalesce(jsonb_typeof(v_dados),'null');
  end if;
  return public.crm_curso_salvar_mvp(v_dados);
end $$;
revoke all on function public.crm_curso_salvar_form_mvp(jsonb) from public, anon;
grant execute on function public.crm_curso_salvar_form_mvp(jsonb) to authenticated;
notify pgrst, 'reload schema';

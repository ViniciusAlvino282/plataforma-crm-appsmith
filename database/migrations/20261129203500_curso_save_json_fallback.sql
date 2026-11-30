-- Magika CRM: fallback REST seguro para chamadas de cadastro do Appsmith.
-- A assinatura sem nome recebe o corpo inteiro da requisicao JSON caso
-- nenhum overload por parametros nomeados corresponda (PostgREST PGRST202).
-- Preserva auth.uid(), perfis, validacao e gravacao na RPC crm_curso_salvar_mvp.
drop function if exists public.crm_curso_salvar_form_mvp(jsonb);

create function public.crm_curso_salvar_form_mvp(jsonb)
returns uuid
language plpgsql
security invoker
set search_path = ''
as $$
declare
  v_dados jsonb := $1;
begin
  if v_dados is null then
    raise exception 'Corpo de cadastro ausente';
  end if;
  -- Appsmith pode enviar texto JSON serializado; decodificar apenas uma vez.
  if jsonb_typeof(v_dados)='string' then
    if length(v_dados #>> '{}')>25000 then raise exception 'Corpo muito grande'; end if;
    v_dados := (v_dados #>> '{}')::jsonb;
  end if;
  if jsonb_typeof(v_dados) <> 'object' then
    raise exception 'Corpo de cadastro deve ser objeto JSON';
  end if;
  if v_dados ? 'p_dados' then
    v_dados := v_dados->'p_dados';
  elsif v_dados ? 'p_payload' then
    if jsonb_typeof(v_dados->'p_payload')='string' then
      v_dados := (v_dados->>'p_payload')::jsonb;
    else
      v_dados := v_dados->'p_payload';
    end if;
  end if;
  if jsonb_typeof(v_dados)<>'object' then
    raise exception 'Dados do curso invalidos';
  end if;
  return public.crm_curso_salvar_mvp(v_dados);
end $$;

revoke all on function public.crm_curso_salvar_form_mvp(jsonb) from public, anon;
grant execute on function public.crm_curso_salvar_form_mvp(jsonb) to authenticated;
notify pgrst, 'reload schema';

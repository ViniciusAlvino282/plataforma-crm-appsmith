-- Compatibilidade defensiva com o corpo que o plugin REST do Appsmith entrega:
-- um array de exatamente um elemento contendo o payload do curso.
-- Preserva o contrato de autenticacao na RPC original; nunca aceita lote.
create or replace function public.crm_curso_salvar_form_mvp(jsonb)
returns uuid language plpgsql security invoker set search_path = ''
as $$
declare
  v_dados jsonb := $1;
  v_texto text;
  v_i integer;
begin
  if v_dados is null then raise exception 'Corpo de cadastro ausente'; end if;
  for v_i in 1..8 loop
    if jsonb_typeof(v_dados)='array' then
      if jsonb_array_length(v_dados)<>1 then
        raise exception 'Esperado um unico cadastro; recebido array com % itens',jsonb_array_length(v_dados);
      end if;
      v_dados:=v_dados->0;
    elsif jsonb_typeof(v_dados)='string' then
      v_texto:=v_dados #>> '{}';
      if length(v_texto)>25000 then raise exception 'Corpo muito grande';end if;
      begin
        v_dados:=v_texto::jsonb;
      exception when others then
        raise exception 'JSON do cadastro invalido';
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
revoke all on function public.crm_curso_salvar_form_mvp(jsonb) from public,anon;
grant execute on function public.crm_curso_salvar_form_mvp(jsonb) to authenticated;
notify pgrst,'reload schema';

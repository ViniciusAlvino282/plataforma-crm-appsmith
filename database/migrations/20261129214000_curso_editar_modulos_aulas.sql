-- Magika CRM: edição segura do título/duração dos módulos e aulas.
-- Não modifica vínculo com o curso, turma, períodos de acesso ou grupos WhatsApp.
create or replace function public.crm_curso_item_atualizar_mvp(p_tipo text, p_dados jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare
 v_id uuid;
 v_curso uuid;
 v_titulo text;
 v_duracao integer;
begin
 if auth.uid() is null or coalesce(magika_private.perfil(),'') not in ('administrador','operador')
 then raise exception 'Acesso negado' using errcode='42501'; end if;
 if p_dados is null or jsonb_typeof(p_dados)<>'object'
 then raise exception 'Dados de edição inválidos';end if;
 v_id:=nullif(p_dados->>'id','')::uuid;
 v_curso:=nullif(p_dados->>'curso_id','')::uuid;
 v_titulo:=nullif(btrim(p_dados->>'titulo'),'');
 if v_id is null or v_curso is null or v_titulo is null or length(v_titulo)>220
 then raise exception 'Id, curso e título válido são obrigatórios';end if;
 if p_tipo='modulo' then
  update public.curso_modulos m set
    titulo=v_titulo,
    updated_at=now()
  from public.cursos c
  where m.id=v_id and m.curso_id=v_curso and c.id=m.curso_id
    and m.ativo and c.status_publicacao<>'arquivado'
  returning m.id into v_id;
 elsif p_tipo='aula' then
  v_duracao:=nullif(p_dados->>'duracao_estimada_minutos','')::integer;
  if v_duracao is not null and v_duracao<=0 then
   raise exception 'Duração deve ser maior que zero';end if;
  update public.curso_aulas a set
    titulo=v_titulo,
    duracao_estimada_minutos=v_duracao,
    updated_at=now()
  from public.curso_modulos m, public.cursos c
  where a.id=v_id and a.modulo_id=m.id
    and m.curso_id=v_curso and c.id=m.curso_id
    and a.ativo and m.ativo and c.status_publicacao<>'arquivado'
  returning a.id into v_id;
 else
  raise exception 'Tipo de edição não permitido';end if;
 if not found then raise exception 'Conteúdo não encontrado ou arquivado';end if;
 return v_id;
end $$;
revoke all on function public.crm_curso_item_atualizar_mvp(text,jsonb) from public,anon;
grant execute on function public.crm_curso_item_atualizar_mvp(text,jsonb) to authenticated;
notify pgrst, 'reload schema';

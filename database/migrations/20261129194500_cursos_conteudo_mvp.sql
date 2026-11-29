-- Magika CRM - conteúdos do curso: RPCs autenticadas
-- Invariantes: somente administrador/operador escreve. Nenhuma alteração em matrícula,
-- período de acesso, pagamento ou fila WhatsApp. Sem exposições anônimas.
create or replace function public.crm_curso_conteudo_mvp(p_curso_id uuid)
returns jsonb language plpgsql security definer set search_path = ''
as $$
declare v_result jsonb;
begin
 if (select auth.uid()) is null or coalesce(magika_private.perfil(),'') not in ('administrador','operador')
 then raise exception 'Acesso negado' using errcode='42501'; end if;
 if not exists(select 1 from public.cursos where id=p_curso_id) then raise exception 'Curso nao encontrado';end if;
 select jsonb_build_object(
   'curso_id',p_curso_id,
   'modulos',coalesce((
     select jsonb_agg(jsonb_build_object('id',m.id,'titulo',m.titulo,'descricao',m.descricao,'ordem',m.ordem,
       'aulas',coalesce((
         select jsonb_agg(jsonb_build_object('id',a.id,'titulo',a.titulo,'descricao',a.descricao,'tipo',a.tipo,
           'ordem',a.ordem,'duracao_estimada_minutos',a.duracao_estimada_minutos)
           order by a.ordem,a.created_at)
         from public.curso_aulas a where a.modulo_id=m.id and a.ativo
       ),'[]'::jsonb)
     ) order by m.ordem,m.created_at)
     from public.curso_modulos m where m.curso_id=p_curso_id and m.ativo
   ),'[]'::jsonb),
   'materiais',coalesce((
     select jsonb_agg(jsonb_build_object('id',mt.id,'titulo',mt.titulo,'tipo',mt.tipo,'aula_id',mt.aula_id,
       'url_externa',mt.url_externa,'visibilidade',mt.visibilidade,'status_publicacao',mt.status_publicacao)
       order by mt.ordem,mt.created_at)
     from public.curso_materiais mt where mt.curso_id=p_curso_id
   ),'[]'::jsonb)
 ) into v_result;
 return v_result;
end $$;

create or replace function public.crm_curso_item_salvar_mvp(p_tipo text, p_dados jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid;v_curso uuid;v_modulo uuid;v_aula uuid;v_titulo text;v_url text;v_ordem integer;
begin
 if (select auth.uid()) is null or coalesce(magika_private.perfil(),'') not in ('administrador','operador')
 then raise exception 'Acesso negado' using errcode='42501';end if;
 if p_dados is null or jsonb_typeof(p_dados)<>'object' then raise exception 'Dados invalidos';end if;
 v_titulo:=nullif(btrim(p_dados->>'titulo'),'');
 if v_titulo is null or length(v_titulo)>220 then raise exception 'Titulo obrigatorio (max 220)';end if;
 v_ordem:=coalesce(nullif(p_dados->>'ordem','')::int,0);
 if v_ordem<0 then raise exception 'Ordem invalida';end if;
 if p_tipo='modulo' then
   v_curso:=nullif(p_dados->>'curso_id','')::uuid;
   if not exists(select 1 from public.cursos where id=v_curso and status_publicacao<>'arquivado')
   then raise exception 'Curso inexistente ou arquivado';end if;
   insert into public.curso_modulos(curso_id,titulo,descricao,ordem)
   values(v_curso,v_titulo,p_dados->>'descricao',v_ordem) returning id into v_id;
 elsif p_tipo='aula' then
   v_modulo:=nullif(p_dados->>'modulo_id','')::uuid;
   if not exists(select 1 from public.curso_modulos m join public.cursos c on c.id=m.curso_id
     where m.id=v_modulo and m.ativo and c.status_publicacao<>'arquivado')
   then raise exception 'Modulo inexistente ou curso arquivado';end if;
   insert into public.curso_aulas(modulo_id,titulo,descricao,ordem,duracao_estimada_minutos)
   values(v_modulo,v_titulo,p_dados->>'descricao',v_ordem,
     nullif(p_dados->>'duracao_estimada_minutos','')::int) returning id into v_id;
 elsif p_tipo='material' then
   v_curso:=nullif(p_dados->>'curso_id','')::uuid;
   v_aula:=nullif(p_dados->>'aula_id','')::uuid;
   v_url:=nullif(btrim(p_dados->>'url_externa'),'');
   if v_url is null or v_url !~* '^https://[^[:space:]]+$' or length(v_url)>2000
   then raise exception 'Link HTTPS obrigatorio';end if;
   if not exists(select 1 from public.cursos where id=v_curso and status_publicacao<>'arquivado')
   then raise exception 'Curso inexistente ou arquivado';end if;
   if v_aula is not null and not exists (
     select 1 from public.curso_aulas a join public.curso_modulos m on m.id=a.modulo_id
     where a.id=v_aula and m.curso_id=v_curso
   ) then raise exception 'Aula nao pertence ao curso'; end if;
   insert into public.curso_materiais(curso_id,aula_id,titulo,tipo,url_externa,visibilidade,ordem)
   values(v_curso,v_aula,v_titulo,'link',v_url,'interno',v_ordem) returning id into v_id;
 else
   raise exception 'Tipo de item nao permitido';
 end if;
 return v_id;
end $$;

revoke all on function public.crm_curso_conteudo_mvp(uuid) from public,anon;
revoke all on function public.crm_curso_item_salvar_mvp(text,jsonb) from public,anon;
grant execute on function public.crm_curso_conteudo_mvp(uuid) to authenticated;
grant execute on function public.crm_curso_item_salvar_mvp(text,jsonb) to authenticated;

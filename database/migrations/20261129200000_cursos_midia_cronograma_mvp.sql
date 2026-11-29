-- Segundo incremento para o editor do Magika CRM: referências de imagem e cronograma.
-- Segue compatível com as concessões existentes; não altera turmas.inicio_em.
alter table public.curso_midias alter column storage_path drop not null;
alter table public.curso_midias add column if not exists url_externa text;
alter table public.curso_midias add constraint curso_midia_origem_unica
  check ((storage_path is not null) <> (url_externa is not null));
alter table public.curso_midias add constraint curso_midia_url_https
  check (url_externa is null or url_externa ~* '^https://[^[:space:]]+$');

-- Validação cruzada no banco, inclusive para acesso privilegiado às tabelas.
create or replace function magika_private.validar_vinculo_conteudo_mvp()
returns trigger language plpgsql set search_path = ''
as $$
declare v_curso uuid;
begin
 if TG_TABLE_NAME='curso_materiais' and new.aula_id is not null then
   select m.curso_id into v_curso from public.curso_aulas a
   join public.curso_modulos m on m.id=a.modulo_id where a.id=new.aula_id;
   if v_curso is distinct from new.curso_id then
     raise exception 'Aula nao pertence ao curso do material' using errcode='23514';
   end if;
 elsif TG_TABLE_NAME='turma_encontros' and new.aula_id is not null then
   select m.curso_id into v_curso from public.curso_aulas a
   join public.curso_modulos m on m.id=a.modulo_id where a.id=new.aula_id;
   if v_curso is distinct from (select t.curso_id from public.turmas t where t.id=new.turma_id)
   then raise exception 'Aula nao pertence ao curso da turma' using errcode='23514';
   end if;
 end if;
 return new;
end $$;
create trigger validar_material_curso_mvp before insert or update on public.curso_materiais
for each row execute function magika_private.validar_vinculo_conteudo_mvp();
create trigger validar_encontro_curso_mvp before insert or update on public.turma_encontros
for each row execute function magika_private.validar_vinculo_conteudo_mvp();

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
   'midias',coalesce((
     select jsonb_agg(jsonb_build_object('id',im.id,'tipo',im.tipo,'storage_path',im.storage_path,
       'url_externa',im.url_externa,'texto_alternativo',im.texto_alternativo,'ordem',im.ordem)
       order by im.ordem,im.created_at)
     from public.curso_midias im where im.curso_id=p_curso_id
   ),'[]'::jsonb),
   'turmas',coalesce((
     select jsonb_agg(jsonb_build_object('id',t.id,'nome',t.nome,'data_inicio',t.data_inicio,
       'data_fim',t.data_fim,'fuso_horario',t.fuso_horario,'status',t.status,
       'encontros',coalesce((
         select jsonb_agg(jsonb_build_object('id',en.id,'titulo',en.titulo,'inicio_em',en.inicio_em,
           'fim_em',en.fim_em,'plataforma',en.plataforma,'url_transmissao',en.url_transmissao,
           'status',en.status) order by en.inicio_em)
         from public.turma_encontros en where en.turma_id=t.id
       ),'[]'::jsonb)
     ) order by t.data_inicio,t.nome)
     from public.turmas t where t.curso_id=p_curso_id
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
declare v_id uuid;v_curso uuid;v_modulo uuid;v_aula uuid;v_turma uuid;v_fuso text;v_tipo text;v_titulo text;v_url text;v_ordem integer;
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
 elsif p_tipo='midia' then
   v_curso:=nullif(p_dados->>'curso_id','')::uuid;
   v_url:=nullif(btrim(p_dados->>'url_externa'),'');
   v_tipo:=nullif(p_dados->>'tipo_midia','');
   if v_tipo not in ('capa','banner','folder','galeria') then raise exception 'Tipo de imagem invalido';end if;
   if v_url is null or v_url !~* '^https://[^[:space:]]+
 end if;
 return v_id;
end $$;

 or length(v_url)>2000
   then raise exception 'URL HTTPS obrigatoria';end if;
   if not exists(select 1 from public.cursos where id=v_curso and status_publicacao<>'arquivado')
   then raise exception 'Curso inexistente ou arquivado';end if;
   insert into public.curso_midias(curso_id,tipo,url_externa,texto_alternativo,ordem)
   values(v_curso,v_tipo,v_url,v_titulo,v_ordem) returning id into v_id;
 elsif p_tipo='encontro' then
   v_turma:=nullif(p_dados->>'turma_id','')::uuid;
   v_curso:=nullif(p_dados->>'curso_id','')::uuid;
   v_url:=nullif(btrim(p_dados->>'url_transmissao'),'');
   if v_url is not null and (v_url !~* '^https://[^[:space:]]+
 end if;
 return v_id;
end $$;

 or length(v_url)>2000)
   then raise exception 'URL de encontro invalida';end if;
   select t.fuso_horario into v_fuso from public.turmas t join public.cursos c on c.id=t.curso_id
     where t.id=v_turma and t.curso_id=v_curso and c.status_publicacao<>'arquivado';
   if not found then raise exception 'Turma nao pertence ao curso';end if;
   if not exists(select 1 from pg_catalog.pg_timezone_names where name=v_fuso)
   then raise exception 'Fuso horario invalido';end if;
   if nullif(p_dados->>'inicio_local','') is null then raise exception 'Data e horario obrigatorios';end if;
   insert into public.turma_encontros(turma_id,titulo,inicio_em,fuso_horario,plataforma,url_transmissao)
   values(v_turma,v_titulo,((p_dados->>'inicio_local')::timestamp at time zone v_fuso),
     v_fuso,nullif(p_dados->>'plataforma',''),v_url) returning id into v_id;
 else
   raise exception 'Tipo de item nao permitido';
 end if;
 return v_id;
end $$;


revoke all on function public.crm_curso_conteudo_mvp(uuid) from public,anon;
revoke all on function public.crm_curso_item_salvar_mvp(text,jsonb) from public,anon;
grant execute on function public.crm_curso_conteudo_mvp(uuid) to authenticated;
grant execute on function public.crm_curso_item_salvar_mvp(text,jsonb) to authenticated;

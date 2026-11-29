-- MVP cursos | regressao estrutural (executar APOS migration em banco local)
-- Sem alterar dados reais: roda em transacao e faz rollback.
begin;
do $$
declare
  v_count integer;
  v_course uuid;
  v_module uuid;
  v_lesson uuid;
  v_denied boolean := false;
  v_turma_before bigint;
  v_matriculas_before bigint;
  v_pagamentos_before bigint;
  v_periodos_before bigint;
begin
  select count(*) into v_count
  from information_schema.tables where table_schema='public'
    and table_name in ('curso_categorias','curso_modulos','curso_aulas',
                       'curso_midias','curso_materiais','turma_encontros');
  if v_count <> 6 then raise exception 'MVP: tabelas ausentes %/6',v_count; end if;

  select count(*) into v_count
  from pg_class c join pg_namespace n on n.oid=c.relnamespace
  where n.nspname='public'
    and c.relname in ('curso_categorias','curso_modulos','curso_aulas',
                      'curso_midias','curso_materiais','turma_encontros')
    and c.relrowsecurity;
  if v_count <> 6 then raise exception 'MVP: RLS nao habilitado em todas as tabelas'; end if;

  select count(*) into v_count from information_schema.columns
  where table_schema='public' and table_name='turmas' and column_name='hora_inicio';
  if v_count <> 1 then raise exception 'MVP: falta hora_inicio'; end if;

  select count(*) into v_count from information_schema.columns
  where table_schema='public' and table_name='turmas' and column_name='inicio_em';
  if v_count <> 1 then raise exception 'MVP: inicio_em legado removido'; end if;

  select count(*) into v_count from information_schema.columns
  where table_schema='public' and table_name='cursos' and column_name='status_publicacao';
  if v_count <> 1 then raise exception 'MVP: status_publicacao ausente'; end if;

  select count(*) into v_turma_before from public.turmas;
  select count(*) into v_matriculas_before from public.matriculas;
  select count(*) into v_pagamentos_before from public.pagamentos;
  select count(*) into v_periodos_before from public.periodos_acesso;

  insert into public.cursos(nome,descricao,formato,status_publicacao)
  values ('MVP teste isolado','Teste rollback','turma','rascunho') returning id into v_course;
  insert into public.curso_modulos(curso_id,titulo,ordem)
  values(v_course,'Modulo 1',0) returning id into v_module;
  insert into public.curso_aulas(modulo_id,titulo,ordem)
  values(v_module,'Aula 1',0) returning id into v_lesson;
  insert into public.curso_materiais(curso_id,aula_id,titulo,tipo,url_externa)
  values(v_course,v_lesson,'PDF externo','link','https://example.org/aula-1.pdf');
  insert into public.curso_midias(curso_id,tipo,storage_path)
  values(v_course,'capa','cursos/testes/capa.png');

  if (select count(*) from public.turmas)<>v_turma_before
    or (select count(*) from public.matriculas)<>v_matriculas_before
    or (select count(*) from public.pagamentos)<>v_pagamentos_before
    or (select count(*) from public.periodos_acesso)<>v_periodos_before
  then raise exception 'MVP: alterou entidades operacionais durante cadastro de conteudo'; end if;

  -- Sem JWT, RPCs devem negar acesso. Teste como role postgres com auth.uid() nulo.
  perform set_config('request.jwt.claim.sub','',true);
  begin
    perform public.crm_cursos_listar_mvp();
  exception when insufficient_privilege then v_denied:=true;
  end;
  if not v_denied then raise exception 'MVP: RPC de listagem nao negou chamada sem identidade'; end if;

  raise notice 'MVP estrutural: testes passaram; rollback a seguir';
end $$;
rollback;

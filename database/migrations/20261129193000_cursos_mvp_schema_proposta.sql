-- MAGIKA CRM | MVP Cursos e Turmas | Aplicada no Supabase atual em 29/11/2026
-- Migration aditiva. NAO modifica periodos_acesso, pagamentos, operacoes ou workers.
-- Regressão local e homologação por perfil ainda exigidas antes da publicação do Appsmith.

alter table public.cursos
  add column if not exists subtitulo text,
  add column if not exists descricao_curta text,
  add column if not exists slug text,
  add column if not exists carga_horaria_minutos integer,
  add column if not exists status_publicacao text not null default 'rascunho',
  add column if not exists updated_at timestamptz not null default now();
alter table public.cursos
  add constraint cursos_mvp_carga_check check (carga_horaria_minutos is null or carga_horaria_minutos > 0),
  add constraint cursos_mvp_publicacao_check check (status_publicacao in ('rascunho','publicado','pausado','arquivado'));
create unique index if not exists cursos_mvp_slug_unico on public.cursos (lower(slug)) where slug is not null;

-- Compatibilidade: nao remover inicio_em e nao alterar o fuso de turmas antigas.
-- As funcoes atuais ainda podem depender de inicio_em.
alter table public.turmas
  add column if not exists hora_inicio time without time zone,
  add column if not exists capacidade_maxima integer,
  add column if not exists updated_at timestamptz not null default now();
alter table public.turmas
  add constraint turmas_mvp_capacidade_check check (capacidade_maxima is null or capacidade_maxima > 0);
update public.turmas
set hora_inicio = (inicio_em at time zone fuso_horario)::time
where hora_inicio is null and inicio_em is not null and fuso_horario is not null;
-- Nao alterar default fuso_horario ate revisar contrato com os workers.

create table if not exists public.curso_categorias (
 id uuid primary key default gen_random_uuid(),
 nome text not null unique,
 slug text not null unique,
 ativo boolean not null default true,
 created_at timestamptz not null default now()
);
alter table public.cursos add column if not exists categoria_id uuid references public.curso_categorias(id) on delete restrict;

create table if not exists public.curso_modulos (
 id uuid primary key default gen_random_uuid(),
 curso_id uuid not null references public.cursos(id) on delete restrict,
 titulo text not null check (btrim(titulo) <> ''),
 descricao text,
 ordem integer not null default 0 check (ordem >= 0),
 ativo boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists idx_curso_modulos_curso_ordem on public.curso_modulos(curso_id,ordem,id);

create table if not exists public.curso_aulas (
 id uuid primary key default gen_random_uuid(),
 modulo_id uuid not null references public.curso_modulos(id) on delete restrict,
 titulo text not null check (btrim(titulo) <> ''),
 descricao text,
 tipo text not null default 'aula' check (tipo in ('aula','atividade','encontro','material')),
 duracao_estimada_minutos integer check (duracao_estimada_minutos is null or duracao_estimada_minutos > 0),
 ordem integer not null default 0 check (ordem >= 0),
 ativo boolean not null default true,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists idx_curso_aulas_modulo_ordem on public.curso_aulas(modulo_id,ordem,id);

create table if not exists public.curso_midias (
 id uuid primary key default gen_random_uuid(),
 curso_id uuid not null references public.cursos(id) on delete restrict,
 tipo text not null check (tipo in ('capa','banner','folder','galeria')),
 storage_path text not null check (btrim(storage_path)<>''),
 texto_alternativo text,
 ordem integer not null default 0 check (ordem>=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
create index if not exists idx_curso_midias_curso on public.curso_midias(curso_id,tipo,ordem);

create table if not exists public.curso_materiais (
 id uuid primary key default gen_random_uuid(),
 curso_id uuid not null references public.cursos(id) on delete restrict,
 aula_id uuid references public.curso_aulas(id) on delete restrict,
 titulo text not null check (btrim(titulo)<>''),
 tipo text not null check (tipo in ('pdf','imagem','video','link','ebook','outro')),
 storage_path text,
 url_externa text,
 visibilidade text not null default 'interno' check (visibilidade in ('interno','matriculados','publico')),
 status_publicacao text not null default 'rascunho' check (status_publicacao in ('rascunho','publicado','arquivado')),
 ordem integer not null default 0 check (ordem>=0),
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint material_origem_exclusiva check ((storage_path is not null) <> (url_externa is not null)),
 constraint material_url_https check (url_externa is null or url_externa ~* '^https://[^[:space:]]+$')
);
create index if not exists idx_curso_materiais_curso on public.curso_materiais(curso_id,aula_id,ordem);

create table if not exists public.turma_encontros (
 id uuid primary key default gen_random_uuid(),
 turma_id uuid not null references public.turmas(id) on delete restrict,
 aula_id uuid references public.curso_aulas(id) on delete restrict,
 titulo text not null check (btrim(titulo)<>''),
 inicio_em timestamptz not null,
 fim_em timestamptz,
 fuso_horario text not null default 'America/Sao_Paulo',
 plataforma text,
 url_transmissao text,
 status text not null default 'agendado' check (status in ('agendado','realizado','remarcado','cancelado')),
 motivo_alteracao text,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 constraint encontro_fim_apos_inicio check (fim_em is null or fim_em>inicio_em),
 constraint encontro_url_https check (url_transmissao is null or url_transmissao ~* '^https://[^[:space:]]+$')
);
create index if not exists idx_turma_encontros_agenda on public.turma_encontros(turma_id,inicio_em);

-- Nenhuma das novas tabelas e exposta diretamente ao frontend.
-- RPCs com verificacao de auth.uid + perfil privado serao o unico contrato de escrita.
do $$
declare t text;
begin
 foreach t in array array['curso_categorias','curso_modulos','curso_aulas','curso_midias','curso_materiais','turma_encontros']
 loop
  execute format('alter table public.%I enable row level security',t);
  execute format('revoke all on table public.%I from anon, authenticated',t);
 end loop;
end $$;

-- Sem acesso anonimo; cursos e turmas existentes permanecem sob as autorizacoes legadas.
-- Nao mudar grants de cursos/turmas/produtos nesta migration.
create or replace function public.crm_cursos_listar_mvp()
returns jsonb
language plpgsql security definer set search_path = ''
as $$
begin
 if (select auth.uid()) is null or coalesce(magika_private.perfil(),'') not in ('administrador','operador')
 then raise exception 'Acesso negado' using errcode='42501'; end if;
 return coalesce(
  (select jsonb_agg(to_jsonb(c) order by c.nome) from public.cursos c),
  '[]'::jsonb
 );
end $$;

create or replace function public.crm_curso_salvar_mvp(p_dados jsonb)
returns uuid language plpgsql security definer set search_path = ''
as $$
declare v_id uuid; v_nome text; v_formato text; v_descricao text; v_slug text; v_horas int; v_categoria uuid;
begin
 if (select auth.uid()) is null or coalesce(magika_private.perfil(),'') not in ('administrador','operador')
 then raise exception 'Acesso negado' using errcode='42501'; end if;
 if p_dados is null or jsonb_typeof(p_dados)<>'object' then raise exception 'Dados invalidos'; end if;
 v_nome := nullif(btrim(p_dados->>'nome'),'');
 if v_nome is null or length(v_nome)>180 then raise exception 'Nome obrigatorio (max 180)'; end if;
 v_formato := coalesce(nullif(p_dados->>'formato',''),'turma');
 if v_formato not in ('gravado','turma','hibrido') then raise exception 'Formato invalido'; end if;
 v_descricao := p_dados->>'descricao';
 v_slug := nullif(lower(btrim(p_dados->>'slug')),'');
 if v_slug is not null and v_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*$' then raise exception 'Slug invalido'; end if;
 v_horas := nullif(p_dados->>'carga_horaria_minutos','')::int;
 if v_horas is not null and v_horas<=0 then raise exception 'Carga horaria invalida'; end if;
 v_categoria := nullif(p_dados->>'categoria_id','')::uuid;
 v_id := nullif(p_dados->>'id','')::uuid;
 if v_id is null then
  insert into public.cursos(nome,descricao,formato,subtitulo,descricao_curta,slug,carga_horaria_minutos,categoria_id,status_publicacao)
  values (v_nome,v_descricao,v_formato,p_dados->>'subtitulo',p_dados->>'descricao_curta',v_slug,v_horas,v_categoria,'rascunho')
  returning id into v_id;
 else
  update public.cursos set nome=v_nome,descricao=v_descricao,formato=v_formato,
   subtitulo=p_dados->>'subtitulo',descricao_curta=p_dados->>'descricao_curta',slug=v_slug,
   carga_horaria_minutos=v_horas,categoria_id=v_categoria,updated_at=now()
  where id=v_id and status_publicacao<>'arquivado';
  if not found then raise exception 'Curso nao encontrado ou arquivado'; end if;
 end if;
 return v_id;
end $$;

create or replace function public.crm_curso_publicacao_mvp(p_curso_id uuid,p_acao text)
returns void language plpgsql security definer set search_path = ''
as $$
declare v_status text;
begin
 if (select auth.uid()) is null or coalesce(magika_private.perfil(),'') <> 'administrador'
 then raise exception 'Somente administrador' using errcode='42501'; end if;
 if p_acao not in ('publicado','pausado','arquivado','rascunho') then raise exception 'Acao invalida'; end if;
 select status_publicacao into v_status from public.cursos where id=p_curso_id for update;
 if not found then raise exception 'Curso nao encontrado'; end if;
 if v_status='arquivado' then raise exception 'Curso arquivado'; end if;
 if p_acao='publicado' and not exists (
  select 1 from public.curso_modulos m where m.curso_id=p_curso_id and m.ativo
 ) then raise exception 'Curso sem modulo ativo'; end if;
 update public.cursos set status_publicacao=p_acao,updated_at=now() where id=p_curso_id;
 -- Intencionalmente NAO altera produtos.ativo ou matrículas.
end $$;

revoke all on function public.crm_cursos_listar_mvp() from public,anon;
revoke all on function public.crm_curso_salvar_mvp(jsonb) from public,anon;
revoke all on function public.crm_curso_publicacao_mvp(uuid,text) from public,anon;
grant execute on function public.crm_cursos_listar_mvp() to authenticated;
grant execute on function public.crm_curso_salvar_mvp(jsonb) to authenticated;
grant execute on function public.crm_curso_publicacao_mvp(uuid,text) to authenticated;

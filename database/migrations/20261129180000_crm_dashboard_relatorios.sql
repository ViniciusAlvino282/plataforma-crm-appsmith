-- Magika CRM: relatório gerencial somente leitura, com autorização no PostgreSQL.
-- Não altera dados existentes, não depende das listas LIMIT 200 do snapshot.
create or replace function public.crm_dashboard_relatorios()
returns jsonb
language plpgsql
security definer
set search_path = ''
as $function$
declare
  v_perfil text;
  v_result jsonb;
begin
  if auth.uid() is null then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  v_perfil := magika_private.perfil();
  if coalesce(v_perfil,'') not in ('administrador','operador') then
    raise exception 'Acesso negado' using errcode = '42501';
  end if;
  select pg_catalog.jsonb_build_object(
    'perfil',v_perfil,
    'gerado_em',pg_catalog.now(),
    'matriculas_por_curso',(
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'curso',x.nome,'total',x.total,'ativas',x.ativas) order by x.total desc,x.nome),'[]'::jsonb)
      from (
        select c.nome,pg_catalog.count(m.id)::integer as total,
          pg_catalog.count(m.id) filter(where m.status='ativa')::integer as ativas
        from public.cursos c
        left join public.matriculas m on m.curso_id=c.id
        group by c.id,c.nome
        order by total desc,c.nome
        limit 12
      ) x
    ),
    'matriculas_mensais',(
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'mes',pg_catalog.to_char(periodo.mes,'YYYY-MM'),
        'total',coalesce(qtd.total,0)) order by periodo.mes),'[]'::jsonb)
      from pg_catalog.generate_series(
        pg_catalog.date_trunc('month',pg_catalog.now() at time zone 'America/Sao_Paulo') - interval '5 months',
        pg_catalog.date_trunc('month',pg_catalog.now() at time zone 'America/Sao_Paulo'),
        interval '1 month'
      ) periodo(mes)
      left join (
        select pg_catalog.date_trunc('month',coalesce(m.data_matricula::timestamp,m.created_at at time zone 'America/Sao_Paulo')) mes,
               pg_catalog.count(*)::integer total
        from public.matriculas m
        group by 1
      ) qtd on qtd.mes=periodo.mes
    ),
    'pagamentos_mensais',(
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'mes',pg_catalog.to_char(periodo.mes,'YYYY-MM'),
        'valor_brl',coalesce(qtd.valor_brl,0),
        'quantidade',coalesce(qtd.quantidade,0)) order by periodo.mes),'[]'::jsonb)
      from pg_catalog.generate_series(
        pg_catalog.date_trunc('month',pg_catalog.now() at time zone 'America/Sao_Paulo') - interval '5 months',
        pg_catalog.date_trunc('month',pg_catalog.now() at time zone 'America/Sao_Paulo'),
        interval '1 month'
      ) periodo(mes)
      left join (
        select pg_catalog.date_trunc('month',coalesce(p.pago_em,p.comprado_em,p.created_at) at time zone 'America/Sao_Paulo') mes,
          pg_catalog.sum(p.valor) as valor_brl,pg_catalog.count(*)::integer quantidade
        from public.pagamentos p
        where p.status='aprovado' and p.moeda='BRL'
        group by 1
      ) qtd on qtd.mes=periodo.mes
    ),
    'acessos_a_vencer',(
      select pg_catalog.jsonb_build_object(
        'ate_7_dias',pg_catalog.count(*) filter (where p.termina_em<=pg_catalog.now()+interval '7 days'),
        'ate_15_dias',pg_catalog.count(*) filter (where p.termina_em<=pg_catalog.now()+interval '15 days'),
        'ate_30_dias',pg_catalog.count(*) filter (where p.termina_em<=pg_catalog.now()+interval '30 days'))
      from public.periodos_acesso p
      where p.status='ativo' and p.termina_em>pg_catalog.now()
    ),
    'operacoes_whatsapp',(
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'status',x.status,'total',x.total) order by x.status),'[]'::jsonb)
      from (select coalesce(o.status,'nao_informado') status,pg_catalog.count(*)::integer total
        from public.operacoes_grupo_whatsapp o group by 1) x
    ),
    'notificacoes',(
      select coalesce(pg_catalog.jsonb_agg(pg_catalog.jsonb_build_object(
        'status',x.status,'total',x.total) order by x.status),'[]'::jsonb)
      from (select coalesce(n.status,'nao_informado') status,pg_catalog.count(*)::integer total
        from public.notificacoes n group by 1) x
    )
  ) into v_result;
  return v_result;
end;
$function$;
revoke all on function public.crm_dashboard_relatorios() from public,anon;
grant execute on function public.crm_dashboard_relatorios() to authenticated;
comment on function public.crm_dashboard_relatorios() is 'Indicadores agregados do Magika CRM; exige JWT e perfil administrador/operador. Dados atuais podem ser de homologacao.';

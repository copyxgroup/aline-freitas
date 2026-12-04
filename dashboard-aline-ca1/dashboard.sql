-- Execute no mesmo projeto das tabelas hubla_vendas e meta_gasto_diario_aline.
create table if not exists public.aline_cotacoes_diarias (
  data date not null,
  moeda text not null check (moeda ~ '^[A-Z]{3}$' and moeda <> 'BRL'),
  brl_por_unidade numeric not null check (brl_por_unidade > 0),
  primary key (data, moeda)
);
create table if not exists public.aline_ajustes_diarios (
  data date primary key,
  imposto_centavos bigint check (imposto_centavos >= 0),
  outros_custos_centavos bigint check (outros_custos_centavos >= 0)
);
alter table public.aline_cotacoes_diarias enable row level security;
alter table public.aline_ajustes_diarios enable row level security;

create or replace function public.aline_fechamento_diario(p_inicio date, p_fim date)
returns table (
  data date, trafego numeric, imposto bigint,
  vendas bigint, faturamento numeric, lucro numeric
)
language sql stable
set search_path = ''
as $$
  with dias as (
    select p_inicio + n as dia
    from generate_series(
      greatest(0, date '2026-11-21' - p_inicio),
      p_fim - p_inicio
    ) as n
  ), pagos as (
    select (pago_em at time zone 'America/Sao_Paulo')::date as dia,
      count(*) as quantidade,
      sum(valor_bruto_centavos) as bruto,
      bool_and(moeda = 'BRL' and valor_bruto_centavos is not null) as completo
    from public.hubla_vendas
    where projeto = 'aline-freitas'
      and pago_em >= (p_inicio::timestamp at time zone 'America/Sao_Paulo')
      and pago_em < ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
    group by 1
  ), estornos as (
    select (reembolsado_em at time zone 'America/Sao_Paulo')::date as dia,
      sum(valor_reembolsado_centavos) as total,
      bool_and(moeda = 'BRL' and valor_reembolsado_centavos is not null) as completo
    from public.hubla_vendas
    where projeto = 'aline-freitas'
      and reembolsado_em >= (p_inicio::timestamp at time zone 'America/Sao_Paulo')
      and reembolsado_em < ((p_fim + 1)::timestamp at time zone 'America/Sao_Paulo')
    group by 1
  ), gastos as (
    select meta.data as dia,
      case when bool_and(meta.moeda = 'BRL' or cotacao.brl_por_unidade is not null)
        then round(sum(meta.gasto * case when meta.moeda = 'BRL' then 1
          else cotacao.brl_por_unidade end) * 100) end as centavos
    from public.meta_gasto_diario_aline as meta
    left join public.aline_cotacoes_diarias as cotacao
      on cotacao.data = meta.data and cotacao.moeda = meta.moeda
    where meta.data between greatest(p_inicio, date '2026-11-21') and p_fim
    group by meta.data
  )
  select dias.dia, gastos.centavos, ajustes.imposto_centavos,
    coalesce(pagos.quantidade, 0),
    case when coalesce(pagos.completo, true) then coalesce(pagos.bruto, 0) end,
    case when coalesce(pagos.completo, true) and coalesce(estornos.completo, true)
      then coalesce(pagos.bruto, 0) - coalesce(estornos.total, 0)
        - gastos.centavos - ajustes.imposto_centavos - ajustes.outros_custos_centavos
    end
  from dias
  left join pagos on pagos.dia = dias.dia
  left join estornos on estornos.dia = dias.dia
  left join gastos on gastos.dia = dias.dia
  left join public.aline_ajustes_diarios as ajustes on ajustes.data = dias.dia
  order by dias.dia;
$$;

revoke execute on function public.aline_fechamento_diario(date,date) from public, anon, authenticated;
grant execute on function public.aline_fechamento_diario(date,date) to service_role;

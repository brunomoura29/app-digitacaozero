-- Itens do link público (20261015000003) + nome do grupo do produto, pro resumo por grupo
-- na Ordem de Compra. O grupo vem do cadastro atual do produto (não é guardado no item).
-- Mudou o retorno: recria.
drop function if exists public.buscar_itens_por_token(text);

create function public.buscar_itens_por_token(p_token text)
returns table(
  id uuid, pedido_id uuid, produto_id uuid, descricao_original text, sku text, descricao text,
  quantidade numeric, preco_unitario numeric, total_linha numeric, status_match text, posicao integer,
  preco_tabela numeric, politica_percentual numeric, ipi numeric, grupo_nome text
)
language plpgsql
stable security definer
set search_path to 'public'
as $function$
begin
  return query
  select
    pi.id, pi.pedido_id, pi.produto_id, pi.descricao_original, pi.sku, pi.descricao,
    pi.quantidade, pi.preco_unitario, pi.total_linha, pi.status_match, pi.posicao,
    pi.preco_tabela, pi.politica_percentual, pi.ipi, g.nome
  from pedidos_itens pi
  join pedidos p on p.id = pi.pedido_id
  left join produtos pr on pr.id = pi.produto_id
  left join grupos g on g.id = pr.grupo_id
  where p.status not in ('rascunho', 'em_validacao')
    and exists (
      select 1 from compartilhamentos c
      where c.pedido_id = pi.pedido_id
        and c.token = p_token
        and (c.expirado_em is null or c.expirado_em > now())
    )
  order by pi.posicao asc;
end;
$function$;

revoke execute on function public.buscar_itens_por_token(text) from public;
grant execute on function public.buscar_itens_por_token(text) to anon, authenticated;

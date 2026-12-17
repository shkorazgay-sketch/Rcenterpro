-- یەک جار لە SQL Editor جێبەجێی بکە
do $$ declare t text; begin
  foreach t in array array['products','customers','sales','sale_items','customer_debts'] loop
    execute format('drop policy if exists members on public.%I', t);
    execute format('create policy members on public.%I for all to authenticated using (public.is_member()) with check (public.is_member())', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
  end loop;
end $$;

-- فرۆشتن بە یەک هەنگاو: یان هەمووی تۆمار دەبێت یان هیچی
create or replace function public.make_sale(p_product uuid, p_qty int, p_customer text, p_payment text)
returns void language plpgsql set search_path = public as $$
declare p products; c uuid; s uuid; t numeric; n text := nullif(trim(p_customer), '');
begin
  if not is_member() then raise exception 'دەسەڵاتت نییە'; end if;
  select * into p from products where id = p_product for update;
  if p.id is null or p_qty is null or p_qty < 1 or p_qty > p.quantity then raise exception 'کاڵا یان بڕ دروست نییە'; end if;
  if p_payment = 'debt' and n is null then raise exception 'بۆ قەرز ناوی کڕیار پێویستە'; end if;
  if n is not null then
    select id into c from customers where lower(name) = lower(n) limit 1;
    if c is null then insert into customers(name) values (n) returning id into c; end if;
  end if;
  t := p.sale_price * p_qty;
  insert into sales(customer_id, subtotal, total, payment_method, created_by) values (c, t, t, p_payment, auth.uid()) returning id into s;
  insert into sale_items(sale_id, product_id, product_name, quantity, unit_price, line_total) values (s, p.id, p.name, p_qty, p.sale_price, t);
  if p_payment = 'debt' then insert into customer_debts(customer_id, sale_id, amount) values (c, s, t); end if;
  update products set quantity = quantity - p_qty where id = p.id;
end $$;
grant execute on function public.make_sale(uuid, int, text, text) to authenticated;

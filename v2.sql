alter table public.customer_debts add column if not exists created_at timestamptz not null default now();
alter table public.products add column if not exists purchase_price numeric(14,2) not null default 0;
alter table public.shift_entries add column if not exists sale_id uuid references public.sales(id) on delete cascade;

create or replace function public.make_sale(p_product uuid, p_qty int, p_customer text, p_payment text)
returns void language plpgsql set search_path = public as $$
declare p products; h uuid; c uuid; s uuid; t numeric; n text := nullif(trim(p_customer), '');
begin
  select id into h from cash_shifts where closed_at is null limit 1;
  if h is null then raise exception 'سەرەتا شەفتێک بکەرەوە'; end if;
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
  insert into shift_entries(shift_id, item, profit, sale_id) values (h, p.name, (p.sale_price - p.purchase_price) * p_qty, s);
end $$;

create or replace function public.edit_sale(p_sale uuid, p_qty int, p_price numeric)
returns void language plpgsql set search_path = public as $$
declare i sale_items; buy numeric;
begin
  select * into i from sale_items where sale_id = p_sale limit 1;
  if i.sale_id is null or p_qty < 1 or p_price < 0 then raise exception 'زانیاری دروست نییە'; end if;
  update products set quantity = quantity + i.quantity - p_qty where id = i.product_id;
  select i.unit_price - profit / i.quantity into buy from shift_entries where sale_id = p_sale;
  update sale_items set quantity = p_qty, unit_price = p_price, line_total = p_qty * p_price where sale_id = p_sale;
  update sales set subtotal = p_qty * p_price, total = p_qty * p_price where id = p_sale;
  update customer_debts set amount = p_qty * p_price where sale_id = p_sale;
  update shift_entries set profit = (p_price - buy) * p_qty where sale_id = p_sale;
end $$;

create or replace function public.drop_sale(p_sale uuid)
returns void language plpgsql set search_path = public as $$
begin
  update products p set quantity = p.quantity + i.quantity from sale_items i where i.sale_id = p_sale and p.id = i.product_id;
  delete from customer_debts where sale_id = p_sale;
  delete from shift_entries where sale_id = p_sale;
  delete from sale_items where sale_id = p_sale;
  delete from sales where id = p_sale;
end $$;
grant execute on function public.edit_sale(uuid,int,numeric), public.drop_sale(uuid) to authenticated;
notify pgrst, 'reload schema';

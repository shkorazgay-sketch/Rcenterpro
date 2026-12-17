-- ستوونە ونبووەکان زیاد دەکات؛ داتا ناسڕێتەوە
alter table public.products
  add column if not exists sku text,
  add column if not exists sale_price numeric(14,2) not null default 0,
  add column if not exists quantity integer not null default 0,
  add column if not exists created_at timestamptz not null default now();
alter table public.customers
  add column if not exists phone text,
  add column if not exists created_at timestamptz not null default now();
alter table public.sales
  add column if not exists customer_id uuid references public.customers(id) on delete set null,
  add column if not exists subtotal numeric(14,2) not null default 0,
  add column if not exists total numeric(14,2) not null default 0,
  add column if not exists payment_method text not null default 'cash',
  add column if not exists created_by uuid,
  add column if not exists created_at timestamptz not null default now();
alter table public.sale_items
  add column if not exists sale_id uuid references public.sales(id) on delete cascade,
  add column if not exists product_id uuid references public.products(id) on delete set null,
  add column if not exists product_name text,
  add column if not exists quantity integer,
  add column if not exists unit_price numeric(14,2),
  add column if not exists line_total numeric(14,2);
alter table public.customer_debts
  add column if not exists customer_id uuid references public.customers(id) on delete cascade,
  add column if not exists sale_id uuid references public.sales(id) on delete set null,
  add column if not exists amount numeric(14,2) not null default 0,
  add column if not exists note text;
notify pgrst, 'reload schema';

-- لیستی ستوونەکان بۆ دڵنیابوون
select table_name, column_name, is_nullable, column_default
from information_schema.columns
where table_schema = 'public' and table_name in ('products','customers','sales','sale_items','customer_debts')
order by table_name, ordinal_position;

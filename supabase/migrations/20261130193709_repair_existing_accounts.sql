insert into public.profiles (id, display_name)
select
  u.id,
  coalesce(
    nullif(btrim(u.raw_user_meta_data->>'display_name'), ''),
    nullif(split_part(coalesce(u.email,''), '@', 1), ''),
    'Utilisateur'
  )
from auth.users as u
where not exists (
  select 1 from public.profiles as p where p.id=u.id
)
on conflict (id) do nothing;

insert into public.wallets (user_id, wallet_type, balance)
select u.id, wallet_type, 0
from auth.users as u
cross join (values ('FREE'),('POKER'),('REWARD')) as wallet_types(wallet_type)
where not exists (
  select 1
  from public.wallets as w
  where w.user_id=u.id and w.wallet_type=wallet_types.wallet_type
)
on conflict (user_id, wallet_type) do nothing;

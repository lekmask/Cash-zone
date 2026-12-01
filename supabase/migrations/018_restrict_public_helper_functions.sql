revoke all on function public.is_owner() from public, anon;
grant execute on function public.is_owner() to authenticated;
revoke all on function public.is_privileged() from public, anon;
grant execute on function public.is_privileged() to authenticated;

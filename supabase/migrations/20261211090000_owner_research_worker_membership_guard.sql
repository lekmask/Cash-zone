-- Apply the canonical shared OWNER membership and AAL2 helpers after
-- 20261204161514_shared_owner_account_members.sql has installed them.
-- The earlier research-worker migration is intentionally self-contained for
-- chronological replay; this follow-up aligns its policies with the canonical
-- OWNER membership resolver once that resolver exists.
begin;

drop policy if exists owner_revenue_ideas_owner_read on public.owner_revenue_ideas;
create policy owner_revenue_ideas_owner_read
  on public.owner_revenue_ideas for select to authenticated
  using (
    owner_id = (select public.current_owner_account_id())
    and (select public.is_owner_aal2())
  );

drop policy if exists owner_revenue_ideas_owner_insert on public.owner_revenue_ideas;
create policy owner_revenue_ideas_owner_insert
  on public.owner_revenue_ideas for insert to authenticated
  with check (
    owner_id = (select public.current_owner_account_id())
    and (select public.is_owner_aal2())
  );

drop policy if exists owner_agent_research_reports_owner_read on public.owner_agent_research_reports;
create policy owner_agent_research_reports_owner_read
  on public.owner_agent_research_reports for select to authenticated
  using (
    owner_id = (select public.current_owner_account_id())
    and (select public.is_owner_aal2())
  );

commit;

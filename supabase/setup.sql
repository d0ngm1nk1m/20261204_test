begin;

create table if not exists public.home_meal_plans (
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  week_start date not null check (extract(isodow from week_start) = 1),
  meals text[] not null check (
    array_ndims(meals) = 1 and cardinality(meals) = 14
    and array_position(meals, null::text) is null
  ),
  revision integer not null default 0 check (revision >= 0),
  primary key (user_id, week_start)
);

alter table public.home_meal_plans enable row level security;
revoke all on public.home_meal_plans from public, anon, authenticated;
grant select, insert, update (meals, revision) on public.home_meal_plans to authenticated;

drop policy if exists home_meal_plans_select_own on public.home_meal_plans;
create policy home_meal_plans_select_own on public.home_meal_plans
  for select to authenticated using ((select auth.uid()) = user_id);

drop policy if exists home_meal_plans_insert_own on public.home_meal_plans;
create policy home_meal_plans_insert_own on public.home_meal_plans
  for insert to authenticated with check ((select auth.uid()) = user_id);

drop policy if exists home_meal_plans_update_own on public.home_meal_plans;
create policy home_meal_plans_update_own on public.home_meal_plans
  for update to authenticated using ((select auth.uid()) = user_id)
  with check ((select auth.uid()) = user_id);

create schema if not exists home_meal_private;

create or replace function home_meal_private.protect_past_meals()
returns trigger
language plpgsql
set search_path = ''
as $$
declare
  seoul_today date := (statement_timestamp() at time zone 'Asia/Seoul')::date;
  locked_count integer;
begin
  if array_lower(new.meals, 1) is distinct from 1 then
    raise check_violation using message = 'Meal arrays must start at index 1';
  end if;

  if tg_op = 'UPDATE' then
    locked_count := least(14, greatest(0, (seoul_today - old.week_start) * 2));
    if locked_count > 0
       and new.meals[1:locked_count] is distinct from old.meals[1:locked_count] then
      raise check_violation using message = 'Past meals cannot be changed';
    end if;
  end if;
  return new;
end;
$$;

revoke all on function home_meal_private.protect_past_meals() from public, anon, authenticated;

drop trigger if exists home_meal_plans_protect_past on public.home_meal_plans;
create trigger home_meal_plans_protect_past
  before insert or update on public.home_meal_plans
  for each row execute function home_meal_private.protect_past_meals();

commit;

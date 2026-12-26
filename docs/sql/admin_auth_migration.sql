-- 管理画面のセッションとログイン試行制限。
-- 本番への適用は PR のマージ前に、承認を得てから行う。再実行しても安全。
begin;

create table if not exists public.admin_sessions (
  id_hash    text primary key,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table if not exists public.admin_login_attempts (
  id         bigint generated always as identity primary key,
  ip_hash    text not null,
  created_at timestamptz not null default now()
);
create index if not exists admin_login_attempts_ip_idx on public.admin_login_attempts (ip_hash, created_at);

-- ポリシーを作らない = service_role 以外は読み書きできない
alter table public.admin_sessions enable row level security;
alter table public.admin_login_attempts enable row level security;
revoke all on public.admin_sessions, public.admin_login_attempts from public, anon, authenticated;
revoke all on sequence public.admin_login_attempts_id_seq from public, anon, authenticated;
grant select, insert, delete on public.admin_sessions, public.admin_login_attempts to service_role;

-- 15分あたり 接続元ごとに5回、全体で100回まで。24時間を過ぎた記録は削除する。
create or replace function public.admin_register_login_attempt(p_ip_hash text)
returns boolean
language plpgsql
security invoker
set search_path = ''
as $$
begin
  -- 同時実行でも「数えてから記録する」が直列になるようにする
  perform pg_catalog.pg_advisory_xact_lock(pg_catalog.hashtext('admin_login_attempts'));

  delete from public.admin_login_attempts where created_at < pg_catalog.now() - interval '24 hours';

  if (select count(*) from public.admin_login_attempts
        where ip_hash = p_ip_hash and created_at > pg_catalog.now() - interval '15 minutes') >= 5
     or (select count(*) from public.admin_login_attempts
        where created_at > pg_catalog.now() - interval '15 minutes') >= 100 then
    return false;
  end if;

  insert into public.admin_login_attempts (ip_hash) values (p_ip_hash);
  return true;
end;
$$;

revoke execute on function public.admin_register_login_attempt(text) from public, anon, authenticated;
grant execute on function public.admin_register_login_attempt(text) to service_role;

commit;

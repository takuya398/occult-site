#!/usr/bin/env bash
# マイグレーションを使い捨てのローカルPostgreSQLで検証する(本番には接続しない)
# 使い方: PGHOST=<ソケットまたはホスト> PGUSER=postgres tests/db/run.sh
set -euo pipefail
cd "$(dirname "$0")/../.."
db="admin_auth_test_$$"
createdb "$db"
trap 'dropdb "$db"' EXIT
q() { psql -d "$db" -X -q -v ON_ERROR_STOP=1 -tA "$@"; }
expect() { [ "$2" = "$3" ] && echo "ok   $1" || { echo "FAIL $1: $2 != $3"; exit 1; }; }
denied() { if q -c "set role $1" -c "$2" >/dev/null 2>&1; then echo "FAIL $1 allowed: $2"; exit 1; else echo "ok   $1 denied: $2"; fi; }

q -c "do \$\$ begin
  if not exists (select from pg_roles where rolname='anon') then create role anon; end if;
  if not exists (select from pg_roles where rolname='authenticated') then create role authenticated; end if;
  if not exists (select from pg_roles where rolname='service_role') then create role service_role bypassrls; end if;
end \$\$"
# Supabase の既定(新しいテーブルに全権限が付く)を再現する
q -c "grant usage on schema public to anon, authenticated, service_role;
      alter default privileges in schema public grant all on tables to anon, authenticated, service_role;
      alter default privileges in schema public grant all on sequences to anon, authenticated, service_role;
      alter default privileges in schema public grant all on functions to anon, authenticated, service_role;"
q -f docs/sql/admin_auth_migration.sql
q -f docs/sql/admin_auth_migration.sql 2>/dev/null && echo "ok   re-run"

for role in anon authenticated; do
  denied $role "select * from admin_sessions"
  denied $role "insert into admin_sessions values ('x', now())"
  denied $role "delete from admin_login_attempts"
  denied $role "select admin_register_login_attempt('x')"
  denied $role "select nextval('admin_login_attempts_id_seq')"
done

call() { q -c "set role service_role" -c "select admin_register_login_attempt('$1')"; }
results=$(for i in $(seq 30); do call same & done; wait)
expect "30 parallel attempts, 5 allowed" "$(grep -c '^t$' <<<"$results")" 5
results=$(for i in $(seq 150); do call "ip$i" & if ((i % 30 == 0)); then wait; fi; done; wait)
expect "global limit 100 per 15 min" "$(q -c 'select count(*) from admin_login_attempts')" 100
q -c "update admin_login_attempts set created_at = now() - interval '25 hours'"
expect "allowed after window" "$(call same)" t
expect "old records removed" "$(q -c 'select count(*) from admin_login_attempts')" 1

#!/usr/bin/env bash
# PR-B の SQL を、本番の現状を再現した使い捨てDBで検証する(本番には接続しない)
set -euo pipefail
cd "$(dirname "$0")/../.."
db="db_rls_test_$$"
createdb "$db"
trap 'dropdb "$db"' EXIT
q() { psql -d "$db" -X -q -v ON_ERROR_STOP=1 -tA "$@"; }
expect() { [ "$2" = "$3" ] && echo "ok   $1" || { echo "FAIL $1: $2 != $3"; exit 1; }; }
denied() { if q -c "set role $1" -c "$2" >/dev/null 2>&1; then echo "FAIL $1 allowed: $2"; exit 1; else echo "ok   $1 denied: $2"; fi; }
as() { q -c "set role $1" -c "$2"; }
sql() { PGOPTIONS='-c client_min_messages=warning' q -f "$1" >/dev/null; }

sql tests/db/prod_baseline.sql
sql docs/sql/admin_auth_migration.sql
sql docs/sql/db_rls_1_functions.sql
sql docs/sql/db_rls_1_functions.sql && echo "ok   SQL-1 re-run"

# SQL-1 の後は、古いコードの操作がまだ通ること
as anon "insert into comments (slug, article_type, body) values ('a','spots','old code')" && echo "ok   old code still works after SQL-1"
denied anon "select consume_rate_limit('x','y',null,null,1,60)"

sql docs/sql/db_rls_2_lockdown.sql
sql docs/sql/db_rls_2_lockdown.sql && echo "ok   SQL-2 re-run"

tables=$(q -c "select tablename from pg_tables where schemaname='public' order by 1")
for role in anon authenticated; do
  for t in $tables; do
    denied $role "insert into $t default values"
    denied $role "delete from $t"
    denied $role "truncate $t"
    denied $role "update $t set $(q -c "select column_name from information_schema.columns where table_schema='public' and table_name='$t' limit 1") = null"
    denied $role "select * from $t"
  done
  denied $role "select nextval('experiences_story_no_seq')"
  for f in $(q -c "select oid::regprocedure::text from pg_proc where pronamespace='public'::regnamespace and prorettype<>'trigger'::regtype" | tr ' ' '~'); do
    expect "$role cannot execute $f" "$(q -c "select has_function_privilege('$role', '${f//\~/ }', 'execute')")" f
  done
done
expect "no PUBLIC/anon execute on any function" "$(q -c "select count(*) from pg_proc p where pronamespace='public'::regnamespace and has_function_privilege('anon', p.oid, 'execute')")" 0
expect "every function has search_path" "$(q -c "select count(*) from pg_proc where pronamespace='public'::regnamespace and proconfig is null")" 0
denied anon "select ip_hash from comments"
denied anon "select ip_hash from experience_comments"
denied anon "select user_agent_hash from experience_comments"
denied anon "select guest_key from spot_likes"
denied anon "select id from experiences"

# 新しく作るものに anon の権限が付かない
q -c "create table t_new (id bigserial); create function f_new() returns int language sql as 'select 1';
      create function extensions.f_ext() returns int language sql as 'select 1'"
denied anon "select * from t_new"
denied anon "select f_new()"
expect "service_role gets new function" "$(as service_role 'select f_new()')" 1
expect "extension functions stay executable" "$(as service_role 'select extensions.f_ext()')" 1
q -c "drop table t_new; drop function f_new(); drop function extensions.f_ext()"

# 公開データの読み取りは残る
q -c "update comments set is_approved = true"
expect "anon reads approved comments" "$(as anon 'select count(*) from comments where is_approved')" 1
expect "anon counts spot likes" "$(as anon 'select count(slug) from spot_likes')" 0

# service_role の一連の操作
exp=$(as service_role "insert into experiences (slug,title,body,prefecture,genre,scare_level,status) values ('s','t','b','東京都','その他',3,'published') returning id")
hidden=$(as service_role "insert into experiences (slug,title,body,prefecture,genre,scare_level) values ('h','t','b','東京都','その他',3) returning id")
com=$(as service_role "select id from create_experience_comment('$exp','body','name',null,'published','ip','ua')")
expect "comment function works with search_path" "$(q -c "select comment_count from experiences where id='$exp'")" 1
as service_role "select update_experience_comment_status('$com','hidden')" >/dev/null
expect "status function works" "$(q -c "select comment_count from experiences where id='$exp'")" 0
as service_role "update experiences set title='u' where id='$exp'" && echo "ok   updated_at trigger works"

react() { as service_role "select add_experience_reaction('experience','$1','$2','ip','ua')->>'result'"; }
expect "reaction on unpublished" "$(react "$hidden" g)" not_found
expect "reaction on hidden comment" "$(as service_role "select add_experience_reaction('comment','$com','g','ip','ua')->>'result'")" not_found
for i in $(seq 20); do react "$exp" same & done >/dev/null; wait
expect "20 parallel same-key reactions count once" "$(q -c "select like_count from experiences where id='$exp'")" 1
for i in $(seq 20); do react "$exp" "g$i" & done >/dev/null; wait
expect "20 parallel distinct reactions all counted" "$(q -c "select like_count from experiences where id='$exp'")" 21

report() { as service_role "select add_experience_report('experience','$exp','その他',null,'r','ip','ua')->>'result'"; }
expect "report" "$(report)" ok
expect "duplicate report" "$(report)" duplicate
expect "report count once" "$(q -c "select report_count from experiences where id='$exp'")" 1

c=$(q -c "select id from comments limit 1")
for i in $(seq 20); do as service_role "select toggle_comment_like('$c','u$i')" >/dev/null & done; wait
expect "20 parallel goods all counted" "$(q -c "select good_count from comments where id='$c'")" 20
as service_role "select toggle_comment_like('$c','u1')" >/dev/null
expect "toggle removes" "$(q -c "select good_count from comments where id='$c'")" 19

r=$(for i in $(seq 30); do as service_role "select consume_rate_limit('a','ip',null,null,5,60)" & done; wait)
expect "30 parallel attempts, 5 allowed" "$(grep -c '^t$' <<<"$r")" 5
q -c "update rate_limits set window_start = now() - interval '2 minutes'"
expect "allowed after window" "$(as service_role "select consume_rate_limit('a','ip',null,null,5,60)")" t

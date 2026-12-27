-- PR-B SQL-2: 権限の引き締め(新しいコードが本番に反映された「後」に実行する)
-- 先に実行すると、古いコードのコメント投稿・いいねが失敗する。
-- データは削除しない。変更前の状態は db_rls_before.md、戻し方は db_rls_rollback.sql。
begin;

revoke all privileges on table
  public.admin_login_attempts, public.admin_sessions, public.comment_likes,
  public.comments, public.experience_assets, public.experience_comments,
  public.experience_reactions, public.experience_reports,
  public.experience_slug_redirects, public.experiences, public.rate_limits,
  public.spot_likes, public.x_posts
  from public, anon, authenticated;

revoke all privileges on sequence
  public.experiences_story_no_seq, public.admin_login_attempts_id_seq
  from public, anon, authenticated;

-- anon に残すのは「公開データの安全な列の読み取り」だけ(ハッシュ値は含めない)
grant select (id, slug, article_type, author_name, body, created_at, good_count, is_approved)
  on public.comments to anon;
grant select (id, experience_id, comment_no, parent_comment_id, body, display_name, status, like_count, created_at)
  on public.experience_comments to anon;
grant select (slug) on public.spot_likes to anon;

drop policy if exists "Insert comments" on public.comments;
drop policy if exists "reactions_insert_anon" on public.experience_reactions;
drop policy if exists "reactions_select_all" on public.experience_reactions;
drop policy if exists "reports_insert_anon" on public.experience_reports;
drop policy if exists "experiences_select_published" on public.experiences;
drop policy if exists "rate_limits_insert" on public.rate_limits;
drop policy if exists "rate_limits_select" on public.rate_limits;
drop policy if exists "anon can insert spot_likes" on public.spot_likes;
-- 残すもの: "Read approved comments" / "comments_select_published" / "anon can select spot_likes"

revoke all on function
  public.set_updated_at(),
  public.create_experience_comment(uuid,text,text,uuid,text,text,text),
  public.update_experience_comment_status(uuid,text),
  public.admin_register_login_attempt(text),
  public.consume_rate_limit(text,text,text,text,int,int),
  public.add_experience_reaction(text,uuid,text,text,text),
  public.add_experience_report(text,uuid,text,text,text,text,text),
  public.toggle_comment_like(uuid,text)
  from public, anon, authenticated;
grant execute on function
  public.set_updated_at(),
  public.create_experience_comment(uuid,text,text,uuid,text,text,text),
  public.update_experience_comment_status(uuid,text),
  public.admin_register_login_attempt(text),
  public.consume_rate_limit(text,text,text,text,int,int),
  public.add_experience_reaction(text,uuid,text,text,text),
  public.add_experience_report(text,uuid,text,text,text,text,text),
  public.toggle_comment_like(uuid,text)
  to service_role;

alter function public.set_updated_at() set search_path = '';
alter function public.create_experience_comment(uuid,text,text,uuid,text,text,text)
  set search_path = public, pg_temp;
alter function public.update_experience_comment_status(uuid,text)
  set search_path = public, pg_temp;

-- 今後 postgres が作るテーブル・連番・関数に、anon の権限が自動で付かないようにする
alter default privileges for role postgres in schema public revoke all on tables from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on sequences from anon, authenticated;
alter default privileges for role postgres in schema public revoke all on functions from anon, authenticated;
-- 関数の PUBLIC 実行権限はスキーマ指定では外せないため全体で外し、拡張機能の置き場所だけ元に戻す
alter default privileges for role postgres revoke execute on functions from public;
do $$ begin
  if exists (select from pg_namespace where nspname = 'extensions') then
    alter default privileges for role postgres in schema extensions grant execute on functions to public;
  end if;
end $$;

commit;

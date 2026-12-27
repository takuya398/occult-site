-- PR-B の復旧用。丸ごと実行しない。
-- 問題が出た箇所の行だけを、承認を得てから実行する。まずはコード修正で直すことを優先する。
-- 書き込み権限(anon の insert/update/delete)は、戻すと脆弱性が再発するため用意していない。

-- 公開データが表示されない場合(読み取りのみ戻す。ハッシュ列は含めない)
-- grant select (id, slug, article_type, author_name, body, created_at, good_count, is_approved) on public.comments to anon;
-- grant select (id, experience_id, comment_no, parent_comment_id, body, display_name, status, like_count, created_at) on public.experience_comments to anon;
-- grant select (slug) on public.spot_likes to anon;

-- サーバー側の関数実行が失敗する場合
-- grant execute on function public.<関数名>(<引数の型>) to service_role;

-- 今後追加する拡張機能などの関数が実行できない場合(既定値を元に戻す)
-- alter default privileges for role postgres grant execute on functions to public;

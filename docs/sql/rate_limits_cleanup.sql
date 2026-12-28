-- rate_limits の古い記録を削除する手順(PR-E7)
-- 本番での実行は、そのつど承認を得てから。Supabase の SQL Editor で手動で実行する。
-- 回数制限が見るのは直近1時間までなので、7日より古い行は判定に使われない。

-- 1. 件数の確認(読み取りのみ)
select count(*) as total,
       count(*) filter (where window_start < now() - interval '7 days') as to_delete,
       min(window_start) as oldest
  from public.rate_limits;

-- 2. 削除(1 の件数を確認してから、この文だけを実行する)
delete from public.rate_limits
 where window_start < now() - interval '7 days';

# データベースの権限設計

- ブラウザは Supabase に直接接続しない。すべてサーバー経由。
- anon(`src/lib/supabase.ts`、サーバー専用)で読めるのは `comments`、`experience_comments`、`spot_likes` の許可した列のみ。
- 体験談本体などの公開データは、サーバーで service_role を使い、`published` に絞って読む。
- 書き込み・管理: `src/lib/supabase-admin.ts`(service_role、サーバー専用)。
- 回数制限・いいね・通報は DB 関数でまとめて処理する。

## 適用順序
1. `docs/sql/db_rls_1_functions.sql`(マージ前)
2. マージして本番の動作を確認
3. `docs/sql/db_rls_2_lockdown.sql`(マージ後)

SQL-2 の実行後は、PR-B より前のデプロイへ戻すとコメント投稿といいねが失敗する。戻さずに修正して前進する。

## テーブルや関数を追加するとき
- 新しいものには anon の権限が付かない。読み取りが必要な場合は、列を指定して grant とポリシーを追加する。
- 関数には `set search_path` を指定し、service_role にだけ execute を付ける。

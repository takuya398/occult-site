# 管理画面の認証

## 本番反映の手順(順番を守る)
1. Supabase の SQL Editor で `docs/sql/admin_auth_migration.sql` を実行する。
2. Vercel の `occult-site` → Settings → Environment Variables に `ADMIN_SESSION_SECRET` を追加する。
   値は32文字以上のランダムな文字列(パスワード管理ソフトの生成機能など)。適用先は Production のみ。
3. `ADMIN_PASSWORD` が長く推測されにくい値であることを確認する。
4. Pull Request をマージする。
5. `/admin/login` でログインし、管理画面の表示、ログアウト、公開サイトのコメント投稿を確認する。

`ADMIN_PASSWORD` か `ADMIN_SESSION_SECRET` が未設定、または後者が32文字未満なら、管理画面は 503 で拒否する。

## 仕様
- セッションは8時間。ログアウトで失効し、`ADMIN_PASSWORD` か `ADMIN_SESSION_SECRET` を変えると全て失効する(変更後は再デプロイが必要)。
- ログイン試行は15分あたり接続元ごとに5回、全体で100回まで。成功すると、その接続元の記録は消える。
- 失敗の記録(接続元はハッシュ化)は24時間を過ぎると、次のログイン試行時に削除する。試行がなければ残る。
- Preview 環境では GET 以外の要求を拒否する(Vercel のシステム環境変数 `VERCEL_ENV` を使う)。

## 不具合が出たとき
旧コードには認証の不備があるため、revert や Instant Rollback で戻さず、修正を追加して直す。
管理画面に入れない間も公開サイトは動き、投稿の管理は Supabase の Table Editor でできる。
ログイン制限を解除するには `delete from public.admin_login_attempts;` を実行する。

## テスト
- `npm test`
- `npm run test:db`(ローカルの PostgreSQL が必要。本番には接続しない)

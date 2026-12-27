---
paths:
  - "src/app/**/*.ts"
  - "src/app/**/*.tsx"
  - "src/components/experiences/**"
  - "src/lib/**"
  - "src/proxy.ts"
  - "docs/sql/**"
---
# DB・認証のルール(詳細: docs/db-security.md、docs/admin-auth.md)

- ブラウザから Supabase に直接つながない。`src/lib/supabase.ts`(公開キー)も `src/lib/supabase-admin.ts`(管理用キー)もサーバー専用。
- 公開キーで読めるのは `comments`、`experience_comments`、`spot_likes` の許可された列だけ。書き込みはできない。
- 体験談本体などはサーバーで管理用キーを使って読む。公開ページでは `status = "published"` で絞り、必要な列だけをブラウザに渡す。ハッシュ値は渡さない。
- 体験談コメントの作成と状態変更は `create_experience_comment` / `update_experience_comment_status` のみ。
- 利用制限は `consumeRateLimit`(DB関数 `consume_rate_limit`)を使い、失敗したら拒否する。`rate_limits` を直接数える場合は `window_start` で期間を絞る。
- 管理操作は API、Server Action、ページのそれぞれで認証を確認し、設定が欠けていたら拒否する。
- 新しいテーブルと関数には、公開キーの権限を既定で付けない。関数は `search_path` を指定し、`service_role` にだけ実行を許可する。
- 本番SQLは実行しない。`docs/sql/` に書き、人が確認して実行する。

# プラグインとコネクタの使い分け

必要な場合だけ使う。

| 名前 | 使う場面 | 使わない場面 |
|---|---|---|
| GitHub | PR、差分、履歴の確認 | 手元の git で分かること |
| Context7 | 仕様が不明なライブラリを使う時(版は package.json で確認) | 既存コードと同じ書き方、記事制作 |
| Playwright | 画面や操作の確認が必要な時 | 文章だけの変更。本番で投稿しない |
| Superpowers | dev-workflow に挙げた作業だけ | 記事制作、小さな修正 |
| Code Review | 認証・DB・大きな差分のPRを1回 | 小さな修正。PRへの投稿は承認後 |
| Vercel | デプロイ状況、ビルドやエラーの確認 | 環境変数の値の取得 |
| Agentic SEO Check | 重要なページの点検 | 全ページの一律検査 |
| SEO Skills | Google公式の根拠が必要な時 | 一般的な知識で足りる時 |
| Parallel Search | 記事の出典探し、最新情報 | 有料の詳細調査と監視は承認後。重要な事実は元のページで確認する |

## Superpowers の有効化
通常は `.claude/settings.json` で無効にしている。必要なときは `/plugin` の画面で有効にするか、
`claude plugin enable superpowers@synced --scope local`(名前は `claude plugin list` で確認)。作業後は戻す。
claude.ai のクラウド版では、この設定が効かない場合がある。その場合はアプリのプラグイン設定で切り替える。

## トークン消費の比較方法
- 指示ファイルの量: `node scripts/context-size.mjs origin/main`(文字数。無料)
- 実際の使用量: 同じ内容の依頼を導入前後の新しい会話で1回ずつ行い、`/context`(開始時の内訳)と `/usage`(合計)を記録する

## 権限設定(.claude/settings.json)の限界
2026-12-27 に Claude Code 2.1.358 で、模擬APIとダミー値を使って確認。
- `.env` は Read と `cat` を拒否する。`python3` などで直接開くと読めてしまう。
- 列挙した書き方以外の `git push`(オプションの順序違い、スクリプト経由など)は、確認なしで実行される可能性がある。
- claude.ai の Project のクラウドスレッドでは、権限ルールは適用されないと公式に案内されている(https://code.claude.com/docs/en/claude-projects)。

// 公開記事の書き方の検査。通信もファイルの読み取りもしない(テストできる純粋な関数だけ)。
// 設計: occult-docs の docs/plans/2026-12-31-content-image-audit-design.md(PR 1 の範囲)

export type ContentIssue = { id: string; message: string };
export type ContentExclusion = { id: string; reason: string; expires: string };
export type AuditTarget = {
  /** カテゴリー/slug */
  key: string;
  /** 題名・概要・本文。frontmatter は含めない */
  title?: string;
  summary?: string;
  body: string;
  coverAlt?: string;
  coverCredit?: string;
};

const PLACEHOLDER_ALT = [
  /^$/,
  /^(?:scene|cover|image|img|photo|picture|screenshot|thumbnail|画像|写真)[-_ ]?\d*$/i,
  /^[^\s、。]+\.(?:jpe?g|png|webp|gif|avif|svg)$/i,
  /^[0-9a-f]{8}(?:-[0-9a-f]{4}){3}-[0-9a-f]{12}$/i,
];
export const isPlaceholderAlt = (alt: string) => PLACEHOLDER_ALT.some((pattern) => pattern.test(alt.trim()));

const withoutCode = (text: string) => text.replace(/```[\s\S]*?```|`[^`\n]*`/g, "");

const altIssues = ({ key, body, coverAlt }: AuditTarget): ContentIssue[] => {
  const images = [...withoutCode(body).matchAll(/!\[([^\]]*)\]\(\s*<?([^)\s>]+)/g)].map((m) => ({ alt: m[1], src: m[2] }));
  const issues = images
    .filter((image) => isPlaceholderAlt(image.alt))
    .map(({ alt, src }) => {
      const file = src.split(/[?#]/)[0].split("/").pop();
      return { id: `content.alt-placeholder|${key}|${file}`, message: `画像の説明文が仮の値です: 「${alt}」(${file})` };
    });
  if (coverAlt !== undefined && isPlaceholderAlt(coverAlt)) {
    issues.push({ id: `content.alt-placeholder|${key}|cover`, message: `表紙の説明文が仮の値です: 「${coverAlt}」` });
  }
  return issues;
};

const CREDIT_HEADING = /^##\s+画像のクレジット\s*$/m;

const creditIssues = ({ key, body, coverCredit }: AuditTarget): ContentIssue[] => {
  const [article, after] = body.split(CREDIT_HEADING);
  const section = after?.split(/^##\s/m)[0];
  const shown = !!coverCredit || /^(?!\s*[-*>|]).*(?:写真|撮影)[:：]\s*\S.* \/ \S/m.test(article);
  if (shown && section === undefined) {
    return [{ id: `content.credit-section|${key}`, message: "作者の表示がありますが、末尾に「画像のクレジット」の節がありません" }];
  }
  if (section === undefined) return [];
  const issues: ContentIssue[] = [];
  if (!shown) {
    issues.push({ id: `content.credit-section|${key}`, message: "「画像のクレジット」の節がありますが、画像のそばに作者の表示がありません" });
  }
  const entries = section.split("\n").filter((line) => /^\s*[-*]\s/.test(line));
  const incomplete = entries.filter(
    (line) => !/\]\(https?:\/\//.test(line) || (/\bCC(?:0| BY)/.test(line) && !/\]\(https?:\/\/creativecommons\.org\//.test(line)),
  );
  if (entries.length === 0 || incomplete.length > 0) {
    issues.push({ id: `content.credit-license|${key}`, message: "画像のクレジットに、出典またはライセンスへのリンクがありません" });
  }
  return issues;
};

const ASSERTIONS = [
  /信憑性に値する/,
  /科学的に証明された(?:心霊|幽霊|霊|怪異|呪い)/,
  /(?:間違いなく|確実に|必ず)(?:幽霊|亡霊|霊)が(?:出る|現れる|いる)/,
  /(?:間違いなく|確実に|必ず)呪われる/,
];
// 噂として紹介する文と、打ち消す文は対象にしない
const HEARSAY = /という|といわれ|と言われ|とされ|とも|噂|うわさ|語られ|伝え|信じられ|話が|話も|確認(?:でき|されて)/;
const NEGATION = /ない|ません|せず|限ら|根拠|否定|でしょうか|[?？]/;

const assertionIssues = ({ key, title = "", summary = "", body }: AuditTarget): ContentIssue[] => {
  const text = [title, summary, withoutCode(body)].join("\n");
  const sentence = text
    .split("\n")
    .filter((line) => !/^\s*(?:>|#)/.test(line)) // 引用と見出し
    .flatMap((line) => line.replace(/「[^」]*」|『[^』]*』|“[^”]*”/g, "").split(/(?<=[。!！?？])/))
    .find((s) => ASSERTIONS.some((pattern) => pattern.test(s)) && !HEARSAY.test(s) && !NEGATION.test(s));
  return sentence ? [{ id: `content.assertion|${key}`, message: `怪異や評価を断定しています: ${sentence.trim().slice(0, 60)}` }] : [];
};

export const auditContent = (target: AuditTarget): ContentIssue[] => [
  ...altIssues(target),
  ...creditIssues(target),
  ...assertionIssues(target),
];

/**
 * 除外一覧を当てる。
 * blocking: 除外されていない不備 / expired: 期限が切れた除外に当たる不備 / stale: もう不備がなく、消せる除外
 */
export const applyExclusions = (issues: ContentIssue[], exclusions: ContentExclusion[], today: string) => {
  const rules = new Map(exclusions.map((rule) => [rule.id, rule]));
  const found = new Set(issues.map((issue) => issue.id));
  return {
    blocking: issues.filter((issue) => !rules.has(issue.id)),
    expired: issues.filter((issue) => (rules.get(issue.id)?.expires ?? "9999") < today),
    stale: exclusions.filter((rule) => !found.has(rule.id)),
  };
};

/**
 * ランキングや特集など、娯楽として記事を前に出す枠から外す記事。
 * 基準は docs/promotion_rules.md。検索・一覧・新着・関連記事には今までどおり出す。
 */

/** 慰霊・追悼の場、霊園、多くの方が亡くなった災害・戦争・事故 */
const MEMORIAL = {
  spots: [
    "hokutan-yubari",
    "ikoma-tunnel",
    "ioto-tokyo",
    "irei-no-mori",
    "jomon-tunnel",
    "kamiya-park",
    "kodaira-reien",
    "okunoshima",
    "osorezan",
    "sennichi-department-fire",
    "yahashira-cemetery",
  ],
  mysteries: ["mh370"],
};

/** 1900年以降に、実在の人が亡くなった・行方不明になった・被害を受けた事件 */
const INCIDENT = {
  spots: [
    "chitose-ro",
    "doryodo-ato",
    "hotel-katsugyo",
    "inokashira-park",
    "kyu-zenba-tunnel",
    "minamihata-dam",
    "old-fukiage-tunnel",
    "old-inunaki-tunnel",
    "osen-korogashi",
    "oukasou-ryou",
    "tsubono-kosen",
  ],
  mysteries: [
    "beaumont-children-disappearance",
    "bella-in-the-wych-elm",
    "black-dahlia-case",
    "circleville-letters",
    "dyatlov-pass-incident",
    "flannan-isles-lighthouse",
    "glico-morinaga-case",
    "hinterkaifeck-murders",
    "isdal-woman",
    "jonbenet-ramsey-case",
    "lead-masks-case",
    "paraquat-poisonings",
    "sanoku-en-jiken",
    "setagaya-ikka-satsugai-jiken",
    "sodder-children-disappearance",
    "springfield-three",
    "tamam-shud-case",
    "yogtze-case",
    "zodiac-killer",
  ],
};

export const EXCLUDED_KEYS: ReadonlySet<string> = new Set(
  [MEMORIAL, INCIDENT].flatMap((group) => [
    ...group.spots.map((slug) => `spots:${slug}`),
    ...group.mysteries.map((slug) => `mysteries:${slug}`),
  ]),
);

type Candidate = { category: string; slug: string; tags?: string[]; content?: string };

/** 自死と結び付けて語られてきた場所は、相談窓口の表示かタグで判定する */
export const isPromotable = (item: Candidate): boolean =>
  !EXCLUDED_KEYS.has(`${item.category}:${item.slug}`) &&
  !item.content?.includes("{{HOTLINES}}") &&
  !item.tags?.includes("自殺名所");

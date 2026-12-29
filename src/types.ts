export type Category = "spots" | "stories" | "uma" | "entities" | "mysteries" | "legends";
export type Status = "draft" | "published";

export type ImageMedia = {
  type: "image";
  src: string;
  alt: string;
  credit?: string;
  license?: string;
  width?: number;
  height?: number;
};

export type EmbedMedia =
  | { type: "youtube"; url: string; title?: string }
  | { type: "tiktok"; url: string; title?: string };

export type BaseEntry = {
  id: string;
  slug: string;
  title: string;
  ruby?: string;
  summary: string;
  body: string;
  content?: string;
  tags: string[];
  publishedAt: string;
  updatedAt?: string;
  status: Status;
  category: Category;
  coverImage?: ImageMedia;
  images?: ImageMedia[];
  embeds?: EmbedMedia[];
  videoUrls?: string[];
};

export type SourceItem = {
  title: string;
  url?: string;
  /** 内容を確認した日 (YYYY-MM-DD) */
  checkedAt?: string;
  /** 情報源の種類。確実性ではない */
  category?: string;
  /** この出典が裏付ける内容 */
  supports?: string;
};

export type FaqItem = {
  question: string;
  answer: string;
};

export type GeoInfo = {
  scope: "JP" | "INTL";
  prefectures?: string[];
  countries?: string[];
  area?: string;
};

export type FactLevel = "official" | "reported" | "secondary" | "unverified";
export type PhenomenonTag = "named" | "rumor" | "denied" | "fiction";

/** origin は元の証言を表す任意の識別子。転載には同じ値を付ける。 */
export type Testimony = {
  speaker: string;
  publisher: string;
  url: string;
  origin?: string;
};

export type SpotEvaluation = {
  factLevel: FactLevel;
  factBasis: string;
  phenomenonTags: PhenomenonTag[];
  evaluatedAt: string;
  testimonies: Testimony[];
  independentTestimonyCount: number;
};

/** 現地の物理的な危険だけを表す。判断できる情報が足りないときは unrated。 */
export type DangerLevel = 1 | 2 | 3 | 4 | 5 | "unrated";
export type DangerHazard = "collapse" | "fall" | "water" | "traffic" | "wildlife" | "disaster" | "other";
/** 立入りの可否は危険度とは別に持つ(複数可) */
export type AccessStatus = "public" | "conditional" | "private" | "no_entry" | "unknown" | "demolished" | "closed";

export type DangerAssessment = {
  level: DangerLevel;
  hazards: DangerHazard[];
  reason?: string;
  /** 評価の対象区域。立入禁止区域の内部を評価した場合は必須 */
  area?: string;
  accessStatus: AccessStatus[];
  evaluatedAt: string;
};

export type SpotEntry = BaseEntry & {
  category: "spots";
  pref?: string;
  type?: string;
  credibility?: "S" | "A" | "B" | "C" | "D";
  evaluation?: SpotEvaluation;
  danger?: 1 | 2 | 3 | 4 | 5;
  source?: SourceItem[];
  caution?: string[];
  faq?: FaqItem[];
  mapQuery?: string;
  lat?: number;
  lng?: number;
};

export type StoryEntry = BaseEntry & {
  category: "stories";
  type?: string;
  credibility?: "S" | "A" | "B" | "C" | "D";
  danger?: 1 | 2 | 3 | 4 | 5;
  source?: SourceItem[];
  caution?: string[];
};

export type MysteryEra =
  | "ancient"
  | "medieval"
  | "earlyModern"
  | "modern"
  | "contemporary"
  | "unknown";

export type MysteryRegionType = "domestic" | "overseas" | "unknown";

export type MysteryWorldRegion =
  | "asia"
  | "europe"
  | "northAmerica"
  | "southAmerica"
  | "africa"
  | "oceania";

export type MysteryEntry = BaseEntry & {
  category: "mysteries";
  era?: MysteryEra;
  occurredYear?: number | null;
  eraDisplay?: string;
  regionType?: MysteryRegionType;
  worldRegion?: MysteryWorldRegion;
  prefecture?: string;
  placeDisplay?: string;
  credibility?: "S" | "A" | "B" | "C" | "D";
  source?: SourceItem[];
  caution?: string[];
  contentMd?: string;
  createdAt?: string;
};

/**
 * EntityEntry — UmaEntry の上位互換。
 * category: "entities" が正式。
 * region は任意（将来 UFO/宇宙人など多様な存在を扱える）。
 */
export type EntityEntry = BaseEntry & {
  category: "entities";
  type?: string;
  region?: string;
  geo?: GeoInfo;
  danger?: 1 | 2 | 3 | 4 | 5;
  existence_rank: "S" | "A" | "B" | "C" | "D";
  evidence_rank: "A" | "B" | "C" | "D" | "E";
  views: number;
  source?: SourceItem[];
  caution?: string[];
  faq?: FaqItem[];
  createdAt?: string;
  contentMd?: string;
};

export type LegendEntry = Omit<BaseEntry, "category" | "coverImage"> & {
  category: "legends";
  type: "kaidan" | "urban" | "imi-kowa";
  danger?: 1 | 2 | 3 | 4 | 5;
  credibility?: "A" | "B" | "C" | "D" | "E";
  excerpt?: string;
  views30d: number;
  viewsTotal?: number;
  editorPick?: boolean;
  stage?: string;
  motif?: string;
  tone?: string;
  coverImage?: string | ImageMedia;
  sceneImages?: string[];
  sources?: string[];
  source?: SourceItem[];
  caution?: string[];
  images?: ImageMedia[];
  embeds?: EmbedMedia[];
  videoUrls?: string[];
};

export type UmaEntry = BaseEntry & {
  category: "uma";
  type?: string;
  region: string;
  geo?: GeoInfo;
  danger?: 1 | 2 | 3 | 4 | 5;
  existence_rank: "S" | "A" | "B" | "C" | "D";
  evidence_rank: "A" | "B" | "C" | "D" | "E";
  views: number;
  source?: SourceItem[];
  caution?: string[];
  createdAt?: string;
  contentMd?: string;
};

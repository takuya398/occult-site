// 心霊スポット一覧はデータが大きいので、クリックされるまで読み込まない。
export const prefetchFor = (href: string) => (href === "/spots" ? false : undefined);

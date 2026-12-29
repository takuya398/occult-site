import { Card } from "@/components/ui";
import { FACT_LEVEL_LABELS, PHENOMENON_TAG_LABELS } from "@/lib/spot-evaluation-labels";
import type { SpotEvaluation } from "@/types";

/** 2軸評価の表示。色に意味を持たせず、すべて文字で伝える。 */
export default function SpotEvaluationCard({ evaluation }: { evaluation: SpotEvaluation }) {
  const [year, month, day] = evaluation.evaluatedAt.split("-").map(Number);
  return (
    <Card>
      <section aria-labelledby="spot-evaluation-heading" className="text-sm text-zinc-700 dark:text-zinc-300">
        <h2 id="spot-evaluation-heading" className="mb-3 text-sm font-semibold text-zinc-900 dark:text-zinc-100">
          事実の確認度と怪異の伝わり方
        </h2>
        <dl className="space-y-3">
          <div>
            <dt className="text-zinc-500">事実の確認度</dt>
            <dd className="mt-1 text-base font-semibold text-zinc-900 dark:text-zinc-100">
              {FACT_LEVEL_LABELS[evaluation.factLevel]}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">確認対象</dt>
            <dd className="mt-1 leading-relaxed [overflow-wrap:anywhere]">{evaluation.factBasis}</dd>
          </div>
          <div>
            <dt className="text-zinc-500">怪異の伝わり方</dt>
            <dd className="mt-1">
              {evaluation.phenomenonTags.length > 0 ? (
                <ul className="flex flex-wrap gap-2">
                  {evaluation.phenomenonTags.map((tag) => (
                    <li key={tag} className="rounded-full border border-zinc-300 px-3 py-1 dark:border-zinc-600">
                      {PHENOMENON_TAG_LABELS[tag]}
                    </li>
                  ))}
                </ul>
              ) : (
                "該当する分類はありません"
              )}
            </dd>
          </div>
          <div>
            <dt className="text-zinc-500">評価日</dt>
            <dd className="mt-1">
              <time dateTime={evaluation.evaluatedAt}>{`${year}年${month}月${day}日`}</time>
            </dd>
          </div>
        </dl>
        <div className="mt-4 space-y-1 border-t border-zinc-200 pt-3 text-xs leading-relaxed text-zinc-600 dark:border-zinc-700 dark:text-zinc-400">
          <p>
            事実の確認度は、施設の歴史や事件・事故などの事実に関する評価です。心霊現象の実在性や真偽を証明するものではありません。
          </p>
          <p>従来の「信憑性」ランク（S〜D）とは別の指標です。</p>
        </div>
      </section>
    </Card>
  );
}

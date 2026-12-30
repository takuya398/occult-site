import { hotlines, hotlineSource, hotlinesCheckedAt } from "@/lib/hotlines";

export default function HotlineList() {
  const [year, month, day] = hotlinesCheckedAt().split("-").map(Number);
  return (
    <div>
      <p>
        つらい気持ちを抱えているときは、次の窓口に相談できます（{hotlineSource}。{year}年{month}月{day}日確認）。
      </p>
      <ul>
        {hotlines.map((h) => (
          <li key={h.id}>
            {h.name}：<a href={`tel:${h.tel}`}>{h.tel}</a>（{h.hours}）
          </li>
        ))}
      </ul>
    </div>
  );
}

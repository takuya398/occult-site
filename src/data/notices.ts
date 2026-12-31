export type Notice = {
  date: string;
  text: string;
  url?: string;
};

const notices: Notice[] = [
  { date: "2026/12/31", text: "記事の出典の確認と、画像の作者・ライセンスの表示を進めています。" },
  { date: "2026/06/02", text: "心霊体験談の投稿を受け付けています。あなたの不思議な体験をお寄せください。", url: "/experiences/new" },
];

export default notices;

"use client";

import { useState } from "react";
import Link from "next/link";
import { formatStoryNo } from "@/lib/experiences/format";
import { buildExperienceUrl } from "@/lib/experiences/slugify";
import type { CommentStatus } from "@/lib/experiences/types";

export type AdminExperienceComment = {
  id: string;
  comment_no: number;
  body: string;
  display_name: string;
  status: CommentStatus;
  report_count: number;
  created_at: string;
  experiences: { story_no: number; slug: string; title: string } | null;
};

const STATUS: Record<CommentStatus, { label: string; color: string }> = {
  pending: { label: "保留", color: "bg-yellow-900/40 text-yellow-300" },
  published: { label: "公開", color: "bg-green-900/40 text-green-300" },
  hidden: { label: "非公開", color: "bg-orange-900/40 text-orange-300" },
  deleted: { label: "削除済", color: "bg-red-900/40 text-red-300" },
};

const ACTIONS: { status: CommentStatus; label: string; color: string }[] = [
  { status: "published", label: "公開", color: "bg-green-800 text-green-200 hover:bg-green-700" },
  { status: "hidden", label: "非公開", color: "bg-orange-900 text-orange-200 hover:bg-orange-800" },
  { status: "deleted", label: "削除", color: "bg-red-900 text-red-200 hover:bg-red-800" },
];

// サーバーとブラウザで表示がずれないように日本時間に固定する
const formatDate = (iso: string) =>
  new Date(iso).toLocaleString("ja-JP", { timeZone: "Asia/Tokyo" });

export default function AdminExperienceCommentsClient({ comments }: { comments: AdminExperienceComment[] }) {
  const [items, setItems] = useState(comments);
  const [filter, setFilter] = useState<CommentStatus | "all">("all");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  async function changeStatus(id: string, status: CommentStatus) {
    if (status === "deleted" && !confirm("削除しますか？")) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/admin/experience-comments", {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ comment_id: id, status }),
      });
      if (!res.ok) throw new Error();
      setItems((prev) => prev.map((c) => (c.id === id ? { ...c, status } : c)));
    } catch {
      setError("更新に失敗しました。再読み込みしてもう一度お試しください。");
    }
    setLoading(false);
  }

  const count = (s: CommentStatus) => items.filter((c) => c.status === s).length;
  const filtered = filter === "all" ? items : items.filter((c) => c.status === filter);

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center gap-2 text-sm">
        {(["all", "pending", "published", "hidden", "deleted"] as const).map((key) => (
          <button
            key={key}
            onClick={() => setFilter(key)}
            className={`rounded-full px-3 py-1 ${filter === key ? "bg-violet-700 text-white" : "border border-zinc-700 text-zinc-400"}`}
          >
            {key === "all" ? `全て (${items.length})` : `${STATUS[key].label} (${count(key)})`}
          </button>
        ))}
      </div>

      {error && <p role="alert" className="mb-4 text-sm text-red-400">{error}</p>}

      <ul className="space-y-3">
        {filtered.map((c) => (
          <li key={c.id} className="rounded-xl border border-zinc-800 bg-zinc-900/60 p-4">
            <p className="mb-1 flex flex-wrap items-center gap-2 text-xs text-zinc-500">
              <span className={`rounded-full px-2 py-0.5 ${STATUS[c.status].color}`}>{STATUS[c.status].label}</span>
              <span>No.{c.comment_no}</span>
              <span className="text-green-400">{c.display_name}</span>
              <span>{formatDate(c.created_at)}</span>
              {c.report_count > 0 && <span className="font-bold text-red-400">通報 {c.report_count}件</span>}
            </p>
            {c.experiences && (
              <p className="mb-2 text-xs">
                <Link
                  href={buildExperienceUrl(c.experiences.story_no, c.experiences.slug)}
                  target="_blank"
                  className="text-violet-400 hover:underline"
                >
                  {formatStoryNo(c.experiences.story_no)} {c.experiences.title}
                </Link>
              </p>
            )}
            <p className="whitespace-pre-wrap break-words text-sm text-zinc-200">{c.body}</p>
            <div className="mt-3 flex gap-1">
              {ACTIONS.filter((a) => a.status !== c.status).map((a) => (
                <button
                  key={a.status}
                  onClick={() => changeStatus(c.id, a.status)}
                  disabled={loading}
                  className={`rounded px-2 py-0.5 text-xs disabled:opacity-50 ${a.color}`}
                >
                  {a.label}
                </button>
              ))}
            </div>
          </li>
        ))}
      </ul>
      {filtered.length === 0 && (
        <p className="py-8 text-center text-sm text-zinc-500">該当するコメントはありません。</p>
      )}
    </>
  );
}

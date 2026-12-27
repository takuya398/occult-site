"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useState } from "react";

const LINKS = [
  { href: "/admin/experiences", label: "体験談" },
  { href: "/admin/comments", label: "記事コメント" },
  { href: "/admin/experience-comments", label: "体験談コメント" },
  { href: "/admin/experience-reports", label: "通報" },
  { href: "/admin/x-post", label: "X投稿" },
];

export default function AdminNav() {
  const pathname = usePathname();
  const [failed, setFailed] = useState(false);

  async function handleLogout() {
    const res = await fetch("/api/admin/auth", { method: "DELETE" });
    if (res.ok) window.location.href = "/admin/login";
    else setFailed(true);
  }

  return (
    <nav
      aria-label="管理メニュー"
      className="flex flex-wrap items-center gap-2 border-b border-zinc-200 px-4 py-2 dark:border-zinc-800"
    >
      {LINKS.map(({ href, label }) => {
        const current = pathname === href;
        return (
          <Link
            key={href}
            href={href}
            // 認証が必要な画面を先読みしない
            prefetch={false}
            aria-current={current ? "page" : undefined}
            className={`rounded-full px-3 py-1 text-sm ${
              current
                ? "bg-violet-700 text-white"
                : "text-zinc-600 hover:bg-zinc-100 dark:text-zinc-300 dark:hover:bg-zinc-800"
            }`}
          >
            {label}
          </Link>
        );
      })}
      <div className="ml-auto flex items-center gap-3">
        {failed && <span className="text-sm text-red-500">ログアウトに失敗しました</span>}
        <button type="button" onClick={handleLogout} className="text-sm text-zinc-500 underline">
          ログアウト
        </button>
      </div>
    </nav>
  );
}

"use client";

import { useState } from "react";

export default function LogoutButton() {
  const [failed, setFailed] = useState(false);

  async function handleLogout() {
    const res = await fetch("/api/admin/auth", { method: "DELETE" });
    if (res.ok) window.location.href = "/admin/login";
    else setFailed(true);
  }

  return (
    <div className="flex justify-end gap-3 px-6 py-2">
      {failed && <span className="text-sm text-red-500">ログアウトに失敗しました</span>}
      <button type="button" onClick={handleLogout} className="text-sm text-zinc-500 underline">
        ログアウト
      </button>
    </div>
  );
}

import type { Metadata } from "next";
import type { ReactNode } from "react";

// ログイン画面を含む管理画面全体を検索に載せない
export const metadata: Metadata = { robots: { index: false, follow: false } };

export default function AdminLayout({ children }: { children: ReactNode }) {
  return children;
}

import type { ReactNode } from "react";
import { requireAdminPage } from "@/lib/admin/session";
import LogoutButton from "./LogoutButton";

// レイアウトだけに頼らず、各ページと Server Action でも認証を確認すること
export default async function AdminProtectedLayout({ children }: { children: ReactNode }) {
  await requireAdminPage();

  return (
    <>
      <LogoutButton />
      {children}
    </>
  );
}

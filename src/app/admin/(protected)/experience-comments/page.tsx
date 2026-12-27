import { requireAdminPage } from "@/lib/admin/session";
import { createAdminClient } from "@/lib/supabase-admin";
import AdminExperienceCommentsClient, { type AdminExperienceComment } from "./AdminExperienceCommentsClient";

export const dynamic = "force-dynamic";
export const metadata = { robots: { index: false, follow: false } };

export default async function AdminExperienceCommentsPage() {
  await requireAdminPage();
  // ハッシュ値はブラウザに渡さないため、列を指定して取得する
  const { data, error } = await createAdminClient()
    .from("experience_comments")
    .select("id, comment_no, body, display_name, status, report_count, created_at, experiences(story_no, slug, title)")
    .order("created_at", { ascending: false });

  if (error) {
    return <div className="min-h-screen p-8 text-red-500">取得エラー: {error.message}</div>;
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-zinc-100">
      <div className="mx-auto max-w-4xl px-6 py-10">
        <h1 className="mb-6 text-2xl font-bold">体験談コメント 管理</h1>
        <AdminExperienceCommentsClient comments={(data ?? []) as unknown as AdminExperienceComment[]} />
      </div>
    </div>
  );
}

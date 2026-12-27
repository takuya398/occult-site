import { type NextRequest, NextResponse } from "next/server";
import { isSameOrigin } from "@/lib/admin/request";
import { isAdmin } from "@/lib/admin/session";
import { isUuid } from "@/lib/api/input";
import { createAdminClient } from "@/lib/supabase-admin";
import type { ExperienceStatus } from "@/lib/experiences/types";

// 管理操作（ステータス変更）
export async function PATCH(req: NextRequest) {
  if (!isSameOrigin(req.headers)) {
    return NextResponse.json({ error: "Forbidden" }, { status: 403 });
  }
  if (!(await isAdmin())) {
    return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
  }
  let body: Record<string, unknown>;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });
  }

  const id = String(body.id ?? "").trim();
  const status = String(body.status ?? "") as ExperienceStatus;
  const validStatuses: ExperienceStatus[] = ["pending", "published", "rejected", "hidden", "deleted"];

  if (!isUuid(id)) return NextResponse.json({ error: "id が必要です。" }, { status: 400 });
  if (!validStatuses.includes(status)) {
    return NextResponse.json({ error: "無効なステータスです。" }, { status: 400 });
  }

  const adminClient = createAdminClient();

  const updateData: Record<string, unknown> = { status };
  if (status === "published") {
    updateData.published_at = new Date().toISOString();
  }

  const { data, error } = await adminClient
    .from("experiences")
    .update(updateData)
    .eq("id", id)
    .select("id");

  if (error) {
    console.error("[admin/experiences] update error:", error.message);
    return NextResponse.json({ error: "更新に失敗しました。" }, { status: 500 });
  }

  if (!data?.length) {
    return NextResponse.json({ error: "投稿が見つかりません。" }, { status: 404 });
  }

  return NextResponse.json({ ok: true });
}

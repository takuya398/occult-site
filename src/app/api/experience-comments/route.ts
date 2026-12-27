import { type NextRequest, NextResponse } from "next/server";
import { headers } from "next/headers";
import { supabase } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { validateCommentBody, validateDisplayName } from "@/lib/experiences/validate";
import { isClientKey, isUuid, readJsonObject } from "@/lib/api/input";
import { hashIp, hashUserAgent, consumeRateLimit } from "@/lib/experiences/rateLimit";

async function isPublishedExperience(id: string): Promise<boolean> {
  const { data } = await createAdminClient()
    .from("experiences")
    .select("id")
    .eq("id", id)
    .eq("status", "published")
    .maybeSingle();
  return Boolean(data);
}

export async function GET(req: NextRequest) {
  const experienceId = req.nextUrl.searchParams.get("experience_id");
  const sort = req.nextUrl.searchParams.get("sort") ?? "oldest";

  if (!isUuid(experienceId)) {
    return NextResponse.json({ error: "Missing experience_id" }, { status: 400 });
  }

  // 非公開の体験談のコメントは返さない
  if (!(await isPublishedExperience(experienceId))) {
    return NextResponse.json({ error: "Not found" }, { status: 404 });
  }

  let query = supabase
    .from("experience_comments")
    .select("id, comment_no, parent_comment_id, body, display_name, status, like_count, created_at")
    .eq("experience_id", experienceId)
    .in("status", ["published", "hidden", "deleted"]);

  if (sort === "newest") {
    query = query.order("comment_no", { ascending: false });
  } else if (sort === "popular") {
    query = query.order("like_count", { ascending: false }).order("comment_no", { ascending: true });
  } else {
    query = query.order("comment_no", { ascending: true });
  }

  const { data, error } = await query;
  if (error) {
    return NextResponse.json({ error: "Failed to fetch" }, { status: 500 });
  }

  return NextResponse.json({ comments: data ?? [] });
}

export async function POST(req: NextRequest) {
  const headersList = await headers();
  const ip = headersList.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "unknown";
  const ua = headersList.get("user-agent") ?? "";
  const ipHash = hashIp(ip);
  const uaHash = hashUserAgent(ua);

  const body = await readJsonObject(req);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  if (body.website) return NextResponse.json({ ok: true });

  const experienceId = String(body.experience_id ?? "").trim();
  const commentBody = String(body.body ?? "").trim();
  const displayName = String(body.display_name ?? "").trim() || "名無し";
  const parentCommentId = String(body.parent_comment_id ?? "").trim() || null;
  const guestKey = String(body.guest_key ?? "").trim() || null;

  if (!isUuid(experienceId)) return NextResponse.json({ error: "experience_id が必要です。" }, { status: 400 });
  if ((parentCommentId && !isUuid(parentCommentId)) || (guestKey && !isClientKey(guestKey))) {
    return NextResponse.json({ error: "入力が正しくありません。" }, { status: 400 });
  }

  const bodyResult = validateCommentBody(commentBody);
  if (!bodyResult.ok) return NextResponse.json({ error: bodyResult.message }, { status: 400 });

  const nameResult = validateDisplayName(displayName);
  if (!nameResult.ok) return NextResponse.json({ error: nameResult.message }, { status: 400 });

  // 体験談が published か確認
  if (!(await isPublishedExperience(experienceId))) {
    return NextResponse.json({ error: "投稿先が見つかりません。" }, { status: 404 });
  }

  const adminClient = createAdminClient();

  // 返信先は同じ体験談の公開コメントに限る
  if (parentCommentId) {
    const { data: parent } = await adminClient
      .from("experience_comments")
      .select("id")
      .eq("id", parentCommentId)
      .eq("experience_id", experienceId)
      .eq("status", "published")
      .maybeSingle();
    if (!parent) return NextResponse.json({ error: "返信先が見つかりません。" }, { status: 404 });
  }

  if (!(await consumeRateLimit("comment", ipHash, uaHash, guestKey ?? undefined))) {
    return NextResponse.json(
      { error: "短時間に多くのコメントを投稿することはできません。" },
      { status: 429 }
    );
  }

  const commentStatus = bodyResult.status;

  const { data, error } = await adminClient.rpc("create_experience_comment", {
    p_experience_id: experienceId,
    p_body: commentBody,
    p_display_name: displayName,
    p_parent_comment_id: parentCommentId,
    p_status: commentStatus,
    p_ip_hash: ipHash,
    p_user_agent_hash: uaHash,
  });

  if (error) {
    console.error("[experience-comments] rpc error:", error.message);
    return NextResponse.json({ error: "コメントの投稿に失敗しました。" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, comment: data });
}

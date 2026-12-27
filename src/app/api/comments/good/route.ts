import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { isClientKey, isUuid, readJsonObject } from "@/lib/api/input";
import { clientIp, consumeRateLimit, hashIp } from "@/lib/experiences/rateLimit";

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req);
  if (!body) return NextResponse.json({ error: "Invalid request" }, { status: 400 });

  const { commentId, userKey } = body;
  if (!isUuid(commentId) || !isClientKey(userKey)) {
    return NextResponse.json({ error: "Missing params" }, { status: 400 });
  }

  if (!(await consumeRateLimit("comment_good", hashIp(clientIp(req.headers))))) {
    return NextResponse.json({ error: "Too many requests" }, { status: 429 });
  }

  // 承認済みの確認・追加/取り消し・件数更新は DB 関数でまとめて行う
  const { data, error } = await createAdminClient().rpc("toggle_comment_like", {
    p_comment_id: commentId,
    p_user_key: userKey,
  });
  if (error) {
    console.error("[good] rpc error:", error.message);
    return NextResponse.json({ error: "Failed to update" }, { status: 500 });
  }
  if (data.result === "not_found") {
    return NextResponse.json({ error: "Comment not found" }, { status: 404 });
  }

  return NextResponse.json({ liked: data.liked, good_count: data.good_count });
}

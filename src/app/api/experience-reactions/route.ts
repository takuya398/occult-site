import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { isClientKey, isUuid, readJsonObject } from "@/lib/api/input";
import { clientIp, consumeRateLimit, hashIp, hashUserAgent } from "@/lib/experiences/rateLimit";

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const targetType = String(body.target_type ?? "");
  const targetId = String(body.target_id ?? "").trim();
  const guestKey = String(body.guest_key ?? "").trim();

  if (!["experience", "comment"].includes(targetType)) {
    return NextResponse.json({ error: "Invalid target_type" }, { status: 400 });
  }
  if (!isUuid(targetId)) {
    return NextResponse.json({ error: "target_id が必要です。" }, { status: 400 });
  }
  if (!isClientKey(guestKey)) {
    return NextResponse.json({ error: "guest_key が必要です。" }, { status: 400 });
  }

  const ipHash = hashIp(clientIp(req.headers));
  const uaHash = hashUserAgent(req.headers.get("user-agent") ?? "");
  if (!(await consumeRateLimit("reaction", ipHash, uaHash, guestKey))) {
    return NextResponse.json({ error: "短時間に多数の操作はできません。" }, { status: 429 });
  }

  const { data, error } = await createAdminClient().rpc("add_experience_reaction", {
    p_target_type: targetType,
    p_target_id: targetId,
    p_guest_key: guestKey,
    p_ip_hash: ipHash,
    p_user_agent_hash: uaHash,
  });
  if (error) {
    console.error("[experience-reactions] rpc error:", error.message);
    return NextResponse.json({ error: "失敗しました。" }, { status: 500 });
  }
  if (data.result === "not_found") {
    return NextResponse.json({ error: "対象が見つかりません。" }, { status: 404 });
  }
  if (data.result === "duplicate") {
    return NextResponse.json({
      ok: false,
      duplicate: true,
      message: "すでに「怖かった」を押しています。",
    });
  }

  return NextResponse.json({ ok: true, like_count: data.like_count });
}

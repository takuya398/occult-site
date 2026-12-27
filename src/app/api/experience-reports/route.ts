import { type NextRequest, NextResponse } from "next/server";
import { createAdminClient } from "@/lib/supabase-admin";
import { REPORT_REASONS } from "@/lib/experiences/types";
import { isClientKey, isUuid, readJsonObject } from "@/lib/api/input";
import { clientIp, consumeRateLimit, hashIp, hashUserAgent } from "@/lib/experiences/rateLimit";

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const targetType = String(body.target_type ?? "");
  const targetId = String(body.target_id ?? "").trim();
  const reason = String(body.reason ?? "").trim();
  const detail = String(body.detail ?? "").trim() || null;
  const guestKey = String(body.guest_key ?? "").trim() || null;

  if (!["experience", "comment"].includes(targetType)) {
    return NextResponse.json({ error: "Invalid target_type" }, { status: 400 });
  }
  if (!isUuid(targetId)) {
    return NextResponse.json({ error: "target_id が必要です。" }, { status: 400 });
  }
  if (!REPORT_REASONS.includes(reason as never)) {
    return NextResponse.json({ error: "通報理由を選択してください。" }, { status: 400 });
  }
  if ((detail && detail.length > 1000) || (guestKey && !isClientKey(guestKey))) {
    return NextResponse.json({ error: "入力が長すぎます。" }, { status: 400 });
  }

  const ipHash = hashIp(clientIp(req.headers));
  const uaHash = hashUserAgent(req.headers.get("user-agent") ?? "");
  if (!(await consumeRateLimit("report", ipHash, uaHash, guestKey ?? undefined))) {
    return NextResponse.json({ error: "短時間に多数の通報はできません。" }, { status: 429 });
  }

  const { data, error } = await createAdminClient().rpc("add_experience_report", {
    p_target_type: targetType,
    p_target_id: targetId,
    p_reason: reason,
    p_detail: detail,
    p_guest_key: guestKey,
    p_ip_hash: ipHash,
    p_user_agent_hash: uaHash,
  });
  if (error) {
    console.error("[experience-reports] rpc error:", error.message);
    return NextResponse.json({ error: "通報の送信に失敗しました。" }, { status: 500 });
  }
  if (data.result === "not_found") {
    return NextResponse.json({ error: "対象が見つかりません。" }, { status: 404 });
  }
  if (data.result === "duplicate") {
    return NextResponse.json({
      ok: true,
      duplicate: true,
      message: "この投稿はすでに通報済みです。運営が内容を確認します。",
    });
  }

  return NextResponse.json({
    ok: true,
    message: "通報を受け付けました。運営が内容を確認します。",
  });
}

import { type NextRequest, NextResponse } from "next/server";
import { supabase } from "@/lib/supabase";
import { createAdminClient } from "@/lib/supabase-admin";
import { articleExists } from "@/lib/api/articles";
import { isClientKey, readJsonObject } from "@/lib/api/input";
import { clientIp, consumeRateLimit, hashIp } from "@/lib/experiences/rateLimit";

export async function GET(req: NextRequest) {
  const slug = req.nextUrl.searchParams.get("slug");
  if (!slug) {
    return NextResponse.json({ error: "slug が必要です。" }, { status: 400 });
  }
  if (!(await articleExists("spots", slug))) {
    return NextResponse.json({ error: "記事が見つかりません。" }, { status: 404 });
  }

  const { count, error } = await supabase
    .from("spot_likes")
    .select("slug", { count: "exact", head: true })
    .eq("slug", slug);

  if (error) {
    console.error("[spot-likes] select error:", error.message);
    return NextResponse.json({ error: "DB error" }, { status: 500 });
  }

  return NextResponse.json({ count: count ?? 0 });
}

async function countLikes(slug: string): Promise<number | null> {
  const { count } = await supabase
    .from("spot_likes")
    .select("slug", { count: "exact", head: true })
    .eq("slug", slug);
  return count;
}

export async function POST(req: NextRequest) {
  const body = await readJsonObject(req);
  if (!body) return NextResponse.json({ error: "Invalid JSON" }, { status: 400 });

  const slug = String(body.slug ?? "").trim();
  const guestKey = String(body.guest_key ?? "").trim();

  if (!slug) {
    return NextResponse.json({ error: "slug が必要です。" }, { status: 400 });
  }
  if (!isClientKey(guestKey)) {
    return NextResponse.json({ error: "guest_key が必要です。" }, { status: 400 });
  }
  if (!(await articleExists("spots", slug))) {
    return NextResponse.json({ error: "記事が見つかりません。" }, { status: 404 });
  }

  const ipHash = hashIp(clientIp(req.headers));
  if (!(await consumeRateLimit("spot_like", ipHash, undefined, guestKey))) {
    return NextResponse.json({ error: "短時間に多数の操作はできません。" }, { status: 429 });
  }

  const { error: insertError } = await createAdminClient().from("spot_likes").insert({
    slug,
    guest_key: guestKey,
    ip_hash: ipHash,
  });

  if (insertError) {
    if (insertError.code === "23505") {
      return NextResponse.json({
        ok: false,
        duplicate: true,
        count: (await countLikes(slug)) ?? 0,
      });
    }
    console.error("[spot-likes] insert error:", insertError.message);
    return NextResponse.json({ error: "失敗しました。" }, { status: 500 });
  }

  return NextResponse.json({ ok: true, count: (await countLikes(slug)) ?? 1 });
}

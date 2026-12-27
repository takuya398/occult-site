"use server";

import { headers } from "next/headers";
import { createAdminClient } from "@/lib/supabase-admin";
import { articleExists, isCommentArticleType } from "@/lib/api/articles";
import { clientIp, consumeRateLimit, hashIp } from "@/lib/experiences/rateLimit";
import { validateComment } from "./validation";

export type ArticleType = "spots" | "uma" | "legends" | "entities";

export type SubmitCommentState =
  | { status: "idle" }
  | { status: "success" }
  | { status: "error"; message: string };

export async function submitComment(
  slug: string,
  articleType: ArticleType,
  _prevState: SubmitCommentState,
  formData: FormData
): Promise<SubmitCommentState> {
  // Honeypot: ボットはこのフィールドを埋めてしまう
  if (formData.get("website")) {
    return { status: "success" }; // 無言で成功扱い
  }

  const body = (formData.get("body") as string | null) ?? "";
  const rawName = (formData.get("author_name") as string | null) ?? "";
  const authorName = rawName.trim() || "匿名";

  const validation = validateComment(body, rawName);
  if (!validation.ok) {
    return { status: "error", message: validation.message };
  }

  const invalidTarget = { status: "error", message: "投稿先の記事が見つかりません。" } as const;
  if (!isCommentArticleType(articleType) || !(await articleExists(articleType, slug))) {
    return invalidTarget;
  }

  // IPハッシュで連投チェック（60秒以内に3件まで）
  const ipHash = hashIp(clientIp(await headers()));
  if (!(await consumeRateLimit("article_comment", ipHash))) {
    return {
      status: "error",
      message:
        "短時間に複数回投稿することはできません。しばらく待ってから再度お試しください。",
    };
  }

  const { error } = await createAdminClient().from("comments").insert({
    slug,
    article_type: articleType,
    author_name: authorName,
    body: body.trim(),
    ip_hash: ipHash,
    is_approved: false,
  });

  if (error) {
    console.error("[comments] insert error:", error.message);
    return {
      status: "error",
      message: "投稿に失敗しました。しばらく待ってから再度お試しください。",
    };
  }

  return { status: "success" };
}

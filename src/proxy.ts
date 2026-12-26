import { NextRequest, NextResponse } from "next/server";
import { isBlockedPreviewWrite } from "@/lib/admin/request";
import { getAdminConfig, sessionCookieName, verifyToken } from "@/lib/admin/token";

export function proxy(req: NextRequest) {
  if (isBlockedPreviewWrite(process.env.VERCEL_ENV, req.method)) {
    return NextResponse.json({ error: "Preview環境では書き込みできません" }, { status: 403 });
  }

  const { pathname } = req.nextUrl;
  if (pathname !== "/admin" && !pathname.startsWith("/admin/")) {
    const res = NextResponse.next();
    // Preview の書き込み防止が有効かを GET で確認するための目印
    if (process.env.VERCEL_ENV === "preview") res.headers.set("x-preview-readonly", "1");
    return res;
  }

  const config = getAdminConfig();
  if (!config) return new NextResponse("Admin is not configured", { status: 503 });

  // ここでは署名と期限のみ確認する。失効の確認は各ページ・APIで行う
  if (pathname !== "/admin/login" && !verifyToken(config, req.cookies.get(sessionCookieName())?.value)) {
    return NextResponse.redirect(new URL("/admin/login", req.url));
  }
  return NextResponse.next();
}

export const config = {
  matcher: [
    "/admin/:path*",
    "/api/:path*",
    // ページに対する Server Action(JavaScript有効時・無効時)
    { source: "/:path*", has: [{ type: "header", key: "next-action" }] },
    { source: "/:path*", has: [{ type: "header", key: "content-type", value: "multipart/form-data.*" }] },
  ],
};

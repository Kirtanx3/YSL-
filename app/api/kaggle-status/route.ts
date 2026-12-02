import { NextRequest } from "next/server";

export async function GET(req: NextRequest) {
  const paramUrl = req.nextUrl.searchParams.get("url") || "";
  const rawUrl = paramUrl || process.env.KAGGLE_API_URL || "";
  const kaggleUrl = rawUrl.trim().replace(/\/+$/, "");

  if (!/^https?:\/\/.+/.test(kaggleUrl)) {
    return Response.json({ online: false });
  }

  try {
    const res = await fetch(`${kaggleUrl}/health`, {
      headers: { "ngrok-skip-browser-warning": "true" },
      signal: AbortSignal.timeout(3500),
      cache: "no-store",
    });
    if (!res.ok) {
      return Response.json({ online: false });
    }
    const data = await res.json().catch(() => ({}));
    return Response.json({
      online: true,
      model: typeof data?.model === "string" ? data.model : undefined,
    });
  } catch {
    return Response.json({ online: false });
  }
}

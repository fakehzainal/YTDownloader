import { NextResponse } from "next/server";

import { toApiError } from "@/lib/api-error";
import { getVideoSummary, normalizeYoutubeUrl } from "@/lib/youtube";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get("url");

  if (!rawUrl) {
    return NextResponse.json({ message: "Parameter url wajib diisi." }, { status: 400 });
  }

  const normalizedUrl = normalizeYoutubeUrl(rawUrl);
  if (!normalizedUrl) {
    return NextResponse.json(
      { message: "URL YouTube tidak valid atau tidak didukung." },
      { status: 400 }
    );
  }

  try {
    const summary = await getVideoSummary(normalizedUrl);
    return NextResponse.json(summary, {
      status: 200,
      headers: {
        "Cache-Control": "no-store"
      }
    });
  } catch (error) {
    const apiError = toApiError(
      error,
      "Gagal membaca metadata video. Coba ulangi beberapa saat lagi."
    );
    console.error("[youtube/info] failed", {
      url: normalizedUrl,
      status: apiError.status,
      error: apiError.debugMessage
    });

    return NextResponse.json(
      { message: apiError.message },
      { status: apiError.status }
    );
  }
}

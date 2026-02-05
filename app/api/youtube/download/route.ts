import { spawnSync, spawn } from "node:child_process";
import { Readable } from "node:stream";
import ytdl, { type videoFormat } from "@distube/ytdl-core";

import { toApiError } from "@/lib/api-error";
import { normalizeYoutubeUrl, toSafeFilename } from "@/lib/youtube";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

let ffmpegAvailability: boolean | null = null;

function isFfmpegAvailable() {
  if (ffmpegAvailability !== null) {
    return ffmpegAvailability;
  }

  const result = spawnSync("ffmpeg", ["-version"], {
    windowsHide: true,
    timeout: 2000
  });

  ffmpegAvailability = result.status === 0;
  return ffmpegAvailability;
}

function pickBestAudioFormat(formats: videoFormat[]) {
  const audioFormats = formats.filter((format) => format.hasAudio && !format.hasVideo);

  return audioFormats.sort((a, b) => (b.audioBitrate ?? 0) - (a.audioBitrate ?? 0))[0] ?? null;
}

function toResponseBody(stream: Readable): BodyInit {
  return Readable.toWeb(stream) as unknown as BodyInit;
}

export async function GET(request: Request) {
  const { searchParams } = new URL(request.url);
  const rawUrl = searchParams.get("url");
  const rawItag = searchParams.get("itag");

  if (!rawUrl || !rawItag) {
    return Response.json({ message: "Parameter url dan itag wajib diisi." }, { status: 400 });
  }

  const normalizedUrl = normalizeYoutubeUrl(rawUrl);
  if (!normalizedUrl) {
    return Response.json({ message: "URL YouTube tidak valid." }, { status: 400 });
  }

  const itag = Number.parseInt(rawItag, 10);
  if (Number.isNaN(itag)) {
    return Response.json({ message: "Parameter itag harus berupa angka." }, { status: 400 });
  }

  try {
    const info = await ytdl.getInfo(normalizedUrl);
    const format = info.formats.find((item) => item.itag === itag);

    if (!format) {
      return Response.json({ message: "Format yang dipilih tidak tersedia." }, { status: 404 });
    }

    const safeTitle = toSafeFilename(info.videoDetails.title) || `youtube-${info.videoDetails.videoId}`;

    // Untuk format video-only, gabungkan dengan audio terbaik jika ffmpeg tersedia.
    if (format.hasVideo && !format.hasAudio && isFfmpegAvailable()) {
      const audioFormat = pickBestAudioFormat(info.formats);
      if (audioFormat) {
        const videoStream = ytdl.downloadFromInfo(info, {
          quality: format.itag,
          highWaterMark: 1 << 24
        });
        const audioStream = ytdl.downloadFromInfo(info, {
          quality: audioFormat.itag,
          highWaterMark: 1 << 24
        });

        const ffmpeg = spawn(
          "ffmpeg",
          [
            "-hide_banner",
            "-loglevel",
            "error",
            "-i",
            "pipe:3",
            "-i",
            "pipe:4",
            "-map",
            "0:v:0",
            "-map",
            "1:a:0",
            "-c",
            "copy",
            "-f",
            "matroska",
            "pipe:1"
          ],
          {
            windowsHide: true,
            stdio: ["ignore", "pipe", "ignore", "pipe", "pipe"]
          }
        );

        if (!ffmpeg.stdio[3] || !ffmpeg.stdio[4] || !ffmpeg.stdout) {
          videoStream.destroy();
          audioStream.destroy();
          ffmpeg.kill("SIGTERM");

          return Response.json(
            { message: "Gagal menyiapkan proses gabung video dan audio." },
            { status: 500 }
          );
        }

        const ffmpegVideoInput = ffmpeg.stdio[3] as NodeJS.WritableStream;
        const ffmpegAudioInput = ffmpeg.stdio[4] as NodeJS.WritableStream;

        videoStream.pipe(ffmpegVideoInput);
        audioStream.pipe(ffmpegAudioInput);
        ffmpeg.on("error", () => {
          videoStream.destroy();
          audioStream.destroy();
        });

        request.signal.addEventListener("abort", () => {
          videoStream.destroy();
          audioStream.destroy();
          ffmpeg.kill("SIGTERM");
        });

        const headers = new Headers();
        headers.set("Content-Type", "video/x-matroska");
        headers.set("Content-Disposition", `attachment; filename="${safeTitle}.mkv"`);
        headers.set("Cache-Control", "no-store");
        headers.set("X-Muxed-Audio", "true");

        const stream = toResponseBody(ffmpeg.stdout as unknown as Readable);
        return new Response(stream, { headers, status: 200 });
      }
    }

    const extension = format.container || (format.hasVideo ? "mp4" : "m4a");
    const fileName = `${safeTitle}.${extension}`;
    const contentType = format.mimeType?.split(";")[0] ?? "application/octet-stream";
    const sourceStream = ytdl.downloadFromInfo(info, {
      quality: itag,
      highWaterMark: 1 << 24
    });
    const passthroughStream = toResponseBody(sourceStream as unknown as Readable);

    const headers = new Headers();
    headers.set("Content-Type", contentType);
    headers.set("Content-Disposition", `attachment; filename="${fileName}"`);
    headers.set("Cache-Control", "no-store");
    headers.set("X-Muxed-Audio", "false");

    if (format.contentLength) {
      headers.set("Content-Length", format.contentLength);
    }

    return new Response(passthroughStream, { headers, status: 200 });
  } catch (error) {
    const apiError = toApiError(error, "Proses download gagal. Silakan coba format lain.");
    console.error("[youtube/download] failed", {
      url: normalizedUrl,
      itag,
      status: apiError.status,
      error: apiError.debugMessage
    });

    return Response.json(
      { message: apiError.message },
      { status: apiError.status }
    );
  }
}

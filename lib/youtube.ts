import ytdl, { type videoFormat } from "@distube/ytdl-core";

import { type DownloadFormat, type VideoSummary } from "@/lib/types";

const QUALITY_NUMBER_PATTERN = /\d+/;

function estimateSizeMb(format: videoFormat): number | null {
  if (format.contentLength) {
    const parsed = Number.parseInt(format.contentLength, 10);
    if (!Number.isNaN(parsed)) {
      return Number((parsed / (1024 * 1024)).toFixed(2));
    }
  }

  if (!format.bitrate || !format.approxDurationMs) {
    return null;
  }

  const seconds = Number(format.approxDurationMs) / 1000;
  if (Number.isNaN(seconds) || seconds <= 0) {
    return null;
  }

  const bytes = (format.bitrate / 8) * seconds;
  return Number((bytes / (1024 * 1024)).toFixed(2));
}

function scoreFormat(format: videoFormat) {
  if (format.hasVideo && format.qualityLabel) {
    const quality = format.qualityLabel.match(QUALITY_NUMBER_PATTERN)?.[0];
    return Number(quality ?? 0);
  }

  return format.audioBitrate ?? 0;
}

function toDownloadFormat(format: videoFormat): DownloadFormat {
  const mode = format.hasVideo ? "Video" : "Audio";
  const audioSuffix = format.hasVideo && !format.hasAudio ? " - tanpa audio" : "";
  const fpsSuffix = format.hasVideo && format.fps ? ` ${format.fps}fps` : "";
  const quality = format.hasVideo
    ? `${format.qualityLabel ?? "Unknown"}${fpsSuffix}`
    : `${format.audioBitrate ?? "?"} kbps`;

  return {
    itag: format.itag,
    label: `${mode} - ${quality} (${format.container})${audioSuffix}`,
    mimeType: format.mimeType ?? "",
    container: format.container ?? "bin",
    qualityLabel: format.qualityLabel ?? null,
    audioBitrate: format.audioBitrate ?? null,
    estimatedSizeMb: estimateSizeMb(format),
    hasVideo: format.hasVideo,
    hasAudio: format.hasAudio
  };
}

function selectFormats(formats: videoFormat[]): DownloadFormat[] {
  const videoFormats = formats.filter((format) => format.hasVideo);

  const audioOnly = formats.filter((format) => format.hasAudio && !format.hasVideo);

  const merged = [...videoFormats, ...audioOnly].sort((a, b) => {
    if (a.hasVideo !== b.hasVideo) {
      return a.hasVideo ? -1 : 1;
    }

    if (a.hasVideo && b.hasVideo) {
      const qualityDiff = scoreFormat(b) - scoreFormat(a);
      if (qualityDiff !== 0) {
        return qualityDiff;
      }

      // Prioritaskan format yang sudah ada audio untuk kualitas yang sama.
      if (a.hasAudio !== b.hasAudio) {
        return a.hasAudio ? -1 : 1;
      }
    }

    return (b.audioBitrate ?? 0) - (a.audioBitrate ?? 0);
  });
  const unique = new Map<number, DownloadFormat>();

  for (const format of merged) {
    if (!unique.has(format.itag)) {
      unique.set(format.itag, toDownloadFormat(format));
    }
  }

  return Array.from(unique.values());
}

export function normalizeYoutubeUrl(rawUrl: string) {
  const candidate = rawUrl.trim();
  if (!candidate) {
    return null;
  }

  const withProtocol = /^https?:\/\//i.test(candidate) ? candidate : `https://${candidate}`;

  try {
    const parsed = new URL(withProtocol);
    if (!ytdl.validateURL(parsed.toString())) {
      return null;
    }

    return parsed.toString();
  } catch {
    return null;
  }
}

export function toSafeFilename(input: string) {
  return input
    .replace(/[<>:"/\\|?*\u0000-\u001F]/g, "")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, 120);
}

export async function getVideoSummary(url: string): Promise<VideoSummary> {
  const info = await ytdl.getInfo(url);

  const formats = selectFormats(info.formats);
  const details = info.videoDetails;

  return {
    id: details.videoId,
    title: details.title,
    author: details.author.name,
    lengthSeconds: Number.parseInt(details.lengthSeconds, 10) || 0,
    viewCount: details.viewCount,
    thumbnailUrl: details.thumbnails.at(-1)?.url ?? "",
    watchUrl: details.video_url,
    formats
  };
}

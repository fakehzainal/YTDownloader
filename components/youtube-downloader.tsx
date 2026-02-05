"use client";

import Image from "next/image";
import { AlertTriangle, Download, Loader2, ShieldCheck, Video } from "lucide-react";
import { type FormEvent, useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import {
  Select,
  SelectContent,
  SelectGroup,
  SelectItem,
  SelectLabel,
  SelectSeparator,
  SelectTrigger,
  SelectValue
} from "@/components/ui/select";
import { Skeleton } from "@/components/ui/skeleton";
import { type ApiErrorPayload, type DownloadFormat, type VideoSummary } from "@/lib/types";

function formatDuration(lengthSeconds: number) {
  const hours = Math.floor(lengthSeconds / 3600);
  const minutes = Math.floor((lengthSeconds % 3600) / 60);
  const seconds = Math.floor(lengthSeconds % 60);

  if (hours > 0) {
    return `${hours}:${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
  }

  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

function getErrorMessage(payload: unknown) {
  if (typeof payload === "object" && payload !== null && "message" in payload) {
    return String((payload as ApiErrorPayload).message);
  }

  return "Terjadi kesalahan yang tidak diketahui.";
}

function formatOptionText(format: DownloadFormat) {
  const size = format.estimatedSizeMb ? ` - ~${format.estimatedSizeMb} MB` : "";
  return `${format.label}${size}`;
}

export function YoutubeDownloader() {
  const [url, setUrl] = useState("");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [isAnalyzing, setIsAnalyzing] = useState(false);
  const [video, setVideo] = useState<VideoSummary | null>(null);
  const [selectedItag, setSelectedItag] = useState("");

  const selectedFormat = useMemo(
    () => video?.formats.find((item) => item.itag.toString() === selectedItag) ?? null,
    [selectedItag, video]
  );
  const videoFormats = useMemo(
    () => video?.formats.filter((item) => item.hasVideo) ?? [],
    [video]
  );
  const audioFormats = useMemo(
    () => video?.formats.filter((item) => !item.hasVideo && item.hasAudio) ?? [],
    [video]
  );

  async function handleAnalyze(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setErrorMessage(null);

    const normalized = url.trim();
    if (!normalized) {
      setErrorMessage("URL YouTube harus diisi.");
      return;
    }

    setIsAnalyzing(true);
    setVideo(null);
    setSelectedItag("");

    try {
      const params = new URLSearchParams({ url: normalized });
      const response = await fetch(`/api/youtube/info?${params.toString()}`, {
        method: "GET",
        cache: "no-store"
      });

      if (!response.ok) {
        const payload = (await response.json().catch(() => null)) as unknown;
        setErrorMessage(getErrorMessage(payload));
        return;
      }

      const payload = (await response.json()) as VideoSummary;
      if (payload.formats.length === 0) {
        setErrorMessage("Format video/audio tidak ditemukan untuk video ini.");
        return;
      }

      setVideo(payload);
      setSelectedItag(payload.formats[0].itag.toString());
    } catch {
      setErrorMessage("Gagal menghubungi server. Coba lagi.");
    } finally {
      setIsAnalyzing(false);
    }
  }

  function handleDownload() {
    if (!video || !selectedItag) {
      return;
    }

    const params = new URLSearchParams({
      url: video.watchUrl,
      itag: selectedItag
    });

    window.location.assign(`/api/youtube/download?${params.toString()}`);
  }

  return (
    <div className="space-y-5">
      <Card className="border-border/80">
        <CardHeader>
          <CardTitle>Masukkan URL YouTube</CardTitle>
          <CardDescription>
            Tempel link video, pilih format, lalu unduh. Gunakan hanya untuk konten yang Anda miliki
            hak aksesnya.
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form className="space-y-3" onSubmit={handleAnalyze}>
            <div className="space-y-2">
              <Label htmlFor="youtube-url">YouTube URL</Label>
              <Input
                id="youtube-url"
                name="youtube-url"
                type="url"
                placeholder="https://www.youtube.com/watch?v=..."
                autoComplete="off"
                spellCheck={false}
                value={url}
                onChange={(event) => setUrl(event.target.value)}
                required
              />
            </div>
            <Button className="w-full sm:w-auto" disabled={isAnalyzing} type="submit">
              {isAnalyzing ? (
                <>
                  <Loader2 className="h-4 w-4 animate-spin" />
                  Memproses...
                </>
              ) : (
                <>
                  <Video className="h-4 w-4" />
                  Ambil Metadata
                </>
              )}
            </Button>
          </form>
        </CardContent>
        <CardFooter className="flex items-start gap-2 text-xs text-muted-foreground">
          <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0" />
          <p>Server tidak menyimpan file hasil unduhan. Streaming dilakukan langsung dari sumber.</p>
        </CardFooter>
      </Card>

      {isAnalyzing && (
        <Card className="border-border/70">
          <CardContent className="space-y-3 p-6">
            <Skeleton className="h-44 w-full rounded-lg" />
            <Skeleton className="h-5 w-4/5" />
            <Skeleton className="h-5 w-2/5" />
          </CardContent>
        </Card>
      )}

      {errorMessage && (
        <Card className="border-destructive/40 bg-destructive/5">
          <CardContent className="flex items-start gap-2 p-4 text-sm text-destructive">
            <AlertTriangle className="mt-0.5 h-4 w-4 shrink-0" />
            <p>{errorMessage}</p>
          </CardContent>
        </Card>
      )}

      {video && (
        <Card className="border-border/90 bg-card/95">
          <CardHeader>
            <CardTitle className="text-lg">{video.title}</CardTitle>
            <CardDescription>
              {video.author} - {formatDuration(video.lengthSeconds)} -{" "}
              {Number(video.viewCount || "0").toLocaleString("id-ID")} views
            </CardDescription>
          </CardHeader>
          <CardContent className="space-y-4">
            <div className="relative aspect-video overflow-hidden rounded-lg border border-border/70">
              <Image
                src={video.thumbnailUrl}
                alt={video.title}
                fill
                className="object-cover"
                sizes="(max-width: 768px) 100vw, 720px"
                priority={false}
              />
            </div>

            <div className="space-y-2">
              <Label htmlFor="format-select">Pilih format file</Label>
              <Select value={selectedItag} onValueChange={setSelectedItag}>
                <SelectTrigger id="format-select">
                  <SelectValue placeholder="Pilih format" />
                </SelectTrigger>
                <SelectContent>
                  {videoFormats.length > 0 ? (
                    <SelectGroup>
                      <SelectLabel>Video</SelectLabel>
                      {videoFormats.map((format) => (
                        <SelectItem key={format.itag} value={format.itag.toString()}>
                          {formatOptionText(format)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ) : null}
                  {videoFormats.length > 0 && audioFormats.length > 0 ? <SelectSeparator /> : null}
                  {audioFormats.length > 0 ? (
                    <SelectGroup>
                      <SelectLabel>Audio</SelectLabel>
                      {audioFormats.map((format) => (
                        <SelectItem key={format.itag} value={format.itag.toString()}>
                          {formatOptionText(format)}
                        </SelectItem>
                      ))}
                    </SelectGroup>
                  ) : null}
                </SelectContent>
              </Select>
              <p className="text-xs text-muted-foreground">
                Semua varian resolusi video dan bitrate audio yang tersedia dari YouTube akan ditampilkan.
                Sebagian resolusi tinggi bisa berupa video-only (tanpa audio) dan akan otomatis digabung
                dengan audio jika ffmpeg tersedia di server.
              </p>
            </div>
          </CardContent>
          <CardFooter className="flex flex-col items-start gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="text-xs text-muted-foreground">
              {selectedFormat ? (
                <span>
                  Format dipilih: <strong>{selectedFormat.label}</strong>
                </span>
              ) : (
                "Pilih salah satu format yang tersedia."
              )}
            </div>
            <Button disabled={!selectedItag} onClick={handleDownload}>
              <Download className="h-4 w-4" />
              Download
            </Button>
          </CardFooter>
        </Card>
      )}
    </div>
  );
}

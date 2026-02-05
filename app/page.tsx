import { DownloadCloud } from "lucide-react";

import { YoutubeDownloader } from "@/components/youtube-downloader";

export default function HomePage() {
  return (
    <main className="relative min-h-screen overflow-hidden px-4 py-10 sm:px-6 lg:px-8">
      <div className="pointer-events-none absolute inset-0 -z-10">
        <div className="absolute left-1/2 top-[-120px] h-[320px] w-[320px] -translate-x-1/2 rounded-full bg-primary/20 blur-3xl" />
        <div className="absolute bottom-[-100px] right-[-80px] h-[280px] w-[280px] rounded-full bg-cyan-300/20 blur-3xl" />
      </div>
      <section className="container max-w-3xl animate-fade-up">
        <div className="mb-7 flex items-center gap-3">
          <div className="rounded-lg border border-border/80 bg-background/80 p-2">
            <DownloadCloud className="h-6 w-6 text-primary" />
          </div>
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-muted-foreground">
              YTDownload
            </p>
            <h1 className="text-3xl font-semibold leading-tight">
              YouTube Video Downloader
            </h1>
          </div>
        </div>
        <YoutubeDownloader />
      </section>
    </main>
  );
}

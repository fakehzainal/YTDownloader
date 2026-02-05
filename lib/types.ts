export interface DownloadFormat {
  itag: number;
  label: string;
  mimeType: string;
  container: string;
  qualityLabel: string | null;
  audioBitrate: number | null;
  estimatedSizeMb: number | null;
  hasVideo: boolean;
  hasAudio: boolean;
}

export interface VideoSummary {
  id: string;
  title: string;
  author: string;
  lengthSeconds: number;
  viewCount: string;
  thumbnailUrl: string;
  watchUrl: string;
  formats: DownloadFormat[];
}

export interface ApiErrorPayload {
  message: string;
}

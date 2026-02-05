# TubeDrop

Web app Next.js + shadcn untuk mengambil metadata dan mengunduh video/audio dari YouTube.

## Menjalankan project

```bash
npm install
npm run dev
```

Buka `http://localhost:3000`.

## Catatan

- Gunakan fitur download hanya untuk konten yang Anda miliki atau memiliki izin.
- API dibuat dengan streaming agar file tidak disimpan di server.
- Jika `ffmpeg` tersedia di server, format video-only (resolusi tinggi) akan otomatis digabung dengan audio.
# YTDownload

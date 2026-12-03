# Klyra

**Klyra** adalah aplikasi web sisi klien (*client-side*) untuk memeriksa dan membersihkan metadata tersembunyi dari foto (lokasi GPS, informasi kamera, tanggal pengambilan, dan komentar tersembunyi) tanpa mengunggah file ke server dan tanpa menurunkan kualitas gambar.

- **URL Produksi:** https://klyra-wipe.vercel.app
- **Format Didukung:** JPEG (`FF D8 FF`), PNG (`89 50 4E 47`), dan WebP (`RIFF....WEBP`)
- **Fitur Utama:**
  - Pemeriksaan & penghapusan metadata tingkat byte langsung di browser (Web Worker + antrean non-blocking)
  - Peta lokasi GPS interaktif berbasis Leaflet & OpenStreetMap
  - Pemrosesan batch & ekspor sekaligus dalam arsip `.ZIP`
  - Dukungan dwibahasa (`ID` / `EN`)
  - Arsitektur keamanan ketat dengan Content Security Policy (CSP) nonce dinamis per request

## Menjalankan Secara Lokal

```bash
npm install
npm run dev
```

Buka [http://localhost:3000](http://localhost:3000) di browser Anda.

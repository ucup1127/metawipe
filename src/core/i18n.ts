export type Locale = "id" | "en";

export interface TranslationBundle {
  nav: {
    howItWorks: string;
    results: string;
    trySample: string;
    trySampleShort: string;
    switchLanguageLabel: string;
  };
  hero: {
    headline: string;
    subheadline: string;
    dropTitle: string;
    dropLoading: string;
    dropDesc: string;
    selectPhotos: string;
    trySample: string;
    floatGpsTitle: string;
    floatGpsBadge: string;
    floatGpsLocation: string;
    floatGpsDevice: string;
    floatGpsVisible: string;
    floatCleanTitle: string;
    floatCleanGps: string;
    floatCleanDevice: string;
    floatCleanRemoved: string;
    floatCleanSharpness: string;
    floatCleanOriginal: string;
    statQualityValue: string;
    statQualityLabel: string;
    statUploadValue: string;
    statUploadLabel: string;
    uploadBtn: string;
  };
  workspace: {
    titlePrefix: string;
    allCleanDesc: string;
    riskDesc: (count: number) => string;
    removedDesc: (sizeStr: string) => string;
    modeLabel: string;
    modeLossless: string;
    modeCanvas: string;
    scrubAll: string;
    scrubbingAll: string;
    downloadZip: string;
    zipping: string;
    clearAll: string;
  };
  card: {
    badgeClean: string;
    badgeHigh: string;
    badgeMedium: string;
    badgeSafe: string;
    gpsBadge: string;
    tagsRemaining: (count: number) => string;
    tagsFound: (count: number) => string;
    scrubBtn: string;
    scrubbingBtn: string;
    rescrubBtn: string;
    downloadBtn: string;
    hideDetail: string;
    viewMapDetail: string;
    viewDetail: string;
    tabMap: string;
    tabTags: string;
    tabDiff: string;
    searchPlaceholder: string;
    showingTags: (shown: number, total: number) => string;
    colName: string;
    colCategory: string;
    colValue: string;
    noTags: string;
    beforeSize: string;
    afterSize: string;
    verificationLabel: string;
    zeroTagsLeft: string;
    tagsLeftCount: (count: number) => string;
    removedSegmentsTitle: (count: number) => string;
    scrubFirstHint: string;
    canvasFallback: string;
    riskGps: (lat: string, lng: string) => string;
    riskSerial: string;
    riskDevice: string;
    riskDate: string;
    riskSoftware: string;
    riskOtherTags: (count: number) => string;
    riskHiddenSegments: (count: number) => string;
  };
  map: {
    loading: string;
    popupTitle: string;
    openGoogleMaps: string;
    privacyNote: string;
  };
  howItWorks: {
    title: string;
    subtitle: string;
    step1Title: string;
    step1Desc: string;
    step2Title: string;
    step2Desc: string;
    step3Title: string;
    step3Desc: string;
  };
  footer: {
    eyebrow: string;
    desc: string;
    tagline: string;
  };
  errors: {
    emptyFile: string;
    tooLarge: string;
    invalidMagic: string;
    skippedFiles: (names: string, hasMore: boolean) => string;
    readError: string;
    sampleError: string;
    scrubError: string;
    zipError: string;
  };
}

export const TRANSLATIONS: Record<Locale, TranslationBundle> = {
  id: {
    nav: {
      howItWorks: "Cara Kerja",
      results: "Hasil Pemeriksaan",
      trySample: "Coba Foto Contoh",
      trySampleShort: "Foto Contoh",
      switchLanguageLabel: "Pilih Bahasa",
    },
    hero: {
      headline: "BERSIHKAN DATA TERSEMBUNYI DARI FOTO ANDA.",
      subheadline:
        "Hapus lokasi GPS, jenis kamera, dan waktu pengambilan foto secara instan langsung di perangkat Anda—tanpa mengurangi kualitas gambar.",
      dropTitle: "Tarik atau pilih foto di sini",
      dropLoading: "Memeriksa foto Anda...",
      dropDesc:
        "Mendukung banyak foto sekaligus untuk format JPEG, PNG, dan WebP. Kualitas gambar asli tetap terjaga.",
      selectPhotos: "Pilih Foto",
      trySample: "Coba Foto Contoh",
      floatGpsTitle: "Lokasi GPS Ditemukan",
      floatGpsBadge: "RISIKO",
      floatGpsLocation: "Jakarta Pusat • 18.5 m",
      floatGpsDevice: "Perangkat: iPhone 15 Pro",
      floatGpsVisible: "Terlihat",
      floatCleanTitle: "Hasil Pembersihan",
      floatCleanGps: "Koordinat Lokasi GPS",
      floatCleanDevice: "Info Kamera & Waktu",
      floatCleanRemoved: "DIHAPUS",
      floatCleanSharpness: "Ketajaman Gambar",
      floatCleanOriginal: "100% ASLI",
      statQualityValue: "100%",
      statQualityLabel: "Kualitas Foto Asli Terjaga",
      statUploadValue: "0 KB",
      statUploadLabel: "Foto Dikirim ke Server",
      uploadBtn: "Unggah Foto",
    },
    workspace: {
      titlePrefix: "Daftar Foto",
      allCleanDesc: "Semua foto sudah bersih dari data pribadi.",
      riskDesc: (count) =>
        `${count} foto masih menyimpan data tersembunyi.`,
      removedDesc: (sizeStr) =>
        ` Total ${sizeStr} data tersembunyi telah dihapus.`,
      modeLabel: "Mode:",
      modeLossless: "Kualitas Asli",
      modeCanvas: "Ekspor Ulang",
      scrubAll: "Bersihkan Semua",
      scrubbingAll: "Membersihkan...",
      downloadZip: "Unduh .ZIP",
      zipping: "Menyiapkan .ZIP...",
      clearAll: "Hapus Semua",
    },
    card: {
      badgeClean: "BERSIH",
      badgeHigh: "RISIKO TINGGI",
      badgeMedium: "RISIKO SEDANG",
      badgeSafe: "AMAN",
      gpsBadge: "Ada Lokasi GPS",
      tagsRemaining: (count) => `${count} data tersisa`,
      tagsFound: (count) => `${count} data tersembunyi`,
      scrubBtn: "Bersihkan Foto",
      scrubbingBtn: "Membersihkan...",
      rescrubBtn: "Bersihkan Ulang",
      downloadBtn: "Unduh Foto",
      hideDetail: "Tutup Detail",
      viewMapDetail: "Lihat Peta & Detail",
      viewDetail: "Lihat Detail",
      tabMap: "Peta Lokasi",
      tabTags: "Daftar Metadata",
      tabDiff: "Before vs After",
      searchPlaceholder: "Cari tag metadata...",
      showingTags: (shown, total) => `${shown} dari ${total} tag`,
      colName: "Nama Tag",
      colCategory: "Kategori",
      colValue: "Nilai",
      noTags: "Tidak ada tag metadata tersembunyi pada foto ini.",
      beforeSize: "Ukuran Awal",
      afterSize: "Ukuran Bersih",
      verificationLabel: "Verifikasi",
      zeroTagsLeft: "0 Tag Tersisa",
      tagsLeftCount: (count) => `${count} Tag`,
      removedSegmentsTitle: (count) =>
        `Segmen Data yang Dihapus (${count})`,
      scrubFirstHint:
        "Klik Bersihkan Foto terlebih dahulu untuk melihat perbandingan ukuran Before vs After.",
      canvasFallback:
        "Format bukan JPEG/PNG/WebP; otomatis dialihkan ke mode Ekspor Ulang.",
      riskGps: (lat, lng) =>
        `Koordinat lokasi GPS terdeteksi (${lat}, ${lng})`,
      riskSerial: "Nomor seri kamera atau perangkat unik terdeteksi",
      riskDevice: "Informasi merek atau model perangkat terdeteksi",
      riskDate: "Tanggal & waktu pengambilan foto tersimpan",
      riskSoftware: "Informasi aplikasi pengedit atau pembuat tersimpan",
      riskOtherTags: (count) => `${count} data tersembunyi ditemukan`,
      riskHiddenSegments: (count) =>
        `${count} blok data tersembunyi ditemukan`,
    },
    map: {
      loading: "Memuat peta lokasi GPS...",
      popupTitle: "Lokasi GPS Terdeteksi",
      openGoogleMaps: "Buka di Google Maps",
      privacyNote:
        "Siapa pun yang menerima foto asli dapat mengetahui titik lokasi ini. Peta ditampilkan langsung dari OpenStreetMap tanpa mengunggah foto Anda.",
    },
    howItWorks: {
      title: "Cara Kerja",
      subtitle:
        "Tiga langkah cepat untuk melindungi privasi sebelum membagikan foto.",
      step1Title: "Pilih atau Tarik Foto",
      step1Desc:
        "Masukkan satu atau puluhan foto JPEG, PNG, atau WebP sekaligus ke kotak unggah di atas.",
      step2Title: "Cek Data Tersembunyi",
      step2Desc:
        "Lihat apakah foto menyimpan titik lokasi GPS di peta, merek HP, atau tanggal pengambilan.",
      step3Title: "Bersihkan & Unduh",
      step3Desc:
        "Klik Bersihkan Foto lalu unduh satuan atau sekaligus dalam format .ZIP.",
    },
    footer: {
      eyebrow: "Privasi Terjaga 100% di Perangkat Anda",
      desc: "Seluruh pemeriksaan dan pembersihan foto dilakukan langsung di browser Anda. Tidak ada satu pun gambar yang diunggah atau disimpan di server.",
      tagline: "Berjalan lokal tanpa unggah file",
    },
    errors: {
      emptyFile: "File kosong dan tidak berisi data gambar.",
      tooLarge: "Ukuran file melebihi batas aman 50 MB per foto.",
      invalidMagic:
        "Header file tidak valid atau rusak. Hanya foto JPEG, PNG, dan WebP asli yang didukung.",
      skippedFiles: (names, hasMore) =>
        `Sebagian file dilewati karena bukan foto JPEG/PNG/WebP asli atau melebihi 50 MB: ${names}${hasMore ? ", ..." : ""}`,
      readError: "Terjadi kesalahan saat membaca file foto.",
      sampleError: "Gagal membuat foto contoh.",
      scrubError: "Gagal membersihkan foto.",
      zipError: "Gagal membuat file .ZIP.",
    },
  },
  en: {
    nav: {
      howItWorks: "How It Works",
      results: "Audit Results",
      trySample: "Try Sample Photo",
      trySampleShort: "Sample",
      switchLanguageLabel: "Select Language",
    },
    hero: {
      headline: "REMOVE HIDDEN DATA FROM YOUR PHOTOS.",
      subheadline:
        "Erase GPS location, camera details, and capture timestamps instantly on your device—without losing image quality.",
      dropTitle: "Drag or select photos here",
      dropLoading: "Inspecting your photos...",
      dropDesc:
        "Supports batch uploads for JPEG, PNG, and WebP. Original image sharpness stays untouched.",
      selectPhotos: "Select Photos",
      trySample: "Try Sample Photo",
      floatGpsTitle: "GPS Location Found",
      floatGpsBadge: "RISK",
      floatGpsLocation: "Central Jakarta • 18.5 m",
      floatGpsDevice: "Device: iPhone 15 Pro",
      floatGpsVisible: "Exposed",
      floatCleanTitle: "Cleanup Summary",
      floatCleanGps: "GPS Coordinates",
      floatCleanDevice: "Camera & Timestamp",
      floatCleanRemoved: "REMOVED",
      floatCleanSharpness: "Image Quality",
      floatCleanOriginal: "100% ORIGINAL",
      statQualityValue: "100%",
      statQualityLabel: "Original Photo Quality Kept",
      statUploadValue: "0 KB",
      statUploadLabel: "Uploaded to Any Server",
      uploadBtn: "Upload Photos",
    },
    workspace: {
      titlePrefix: "Photo Queue",
      allCleanDesc: "All photos are free of hidden personal data.",
      riskDesc: (count) =>
        `${count} photo${count === 1 ? "" : "s"} still contain hidden data.`,
      removedDesc: (sizeStr) =>
        ` Removed ${sizeStr} of hidden data in total.`,
      modeLabel: "Mode:",
      modeLossless: "Original Quality",
      modeCanvas: "Re-encode",
      scrubAll: "Clean All Photos",
      scrubbingAll: "Cleaning...",
      downloadZip: "Download .ZIP",
      zipping: "Preparing .ZIP...",
      clearAll: "Clear All",
    },
    card: {
      badgeClean: "CLEAN",
      badgeHigh: "HIGH RISK",
      badgeMedium: "MEDIUM RISK",
      badgeSafe: "SAFE",
      gpsBadge: "GPS Exposed",
      tagsRemaining: (count) => `${count} tag${count === 1 ? "" : "s"} left`,
      tagsFound: (count) => `${count} hidden tag${count === 1 ? "" : "s"}`,
      scrubBtn: "Clean Photo",
      scrubbingBtn: "Cleaning...",
      rescrubBtn: "Clean Again",
      downloadBtn: "Download Photo",
      hideDetail: "Hide Details",
      viewMapDetail: "View Map & Details",
      viewDetail: "View Details",
      tabMap: "Location Map",
      tabTags: "Metadata List",
      tabDiff: "Before vs After",
      searchPlaceholder: "Search metadata tags...",
      showingTags: (shown, total) => `${shown} of ${total} tags`,
      colName: "Tag Name",
      colCategory: "Category",
      colValue: "Value",
      noTags: "No hidden metadata tags found in this photo.",
      beforeSize: "Original Size",
      afterSize: "Clean Size",
      verificationLabel: "Verification",
      zeroTagsLeft: "0 Tags Left",
      tagsLeftCount: (count) => `${count} Tag${count === 1 ? "" : "s"}`,
      removedSegmentsTitle: (count) => `Removed Data Blocks (${count})`,
      scrubFirstHint:
        "Click Clean Photo first to view the Before vs After size comparison.",
      canvasFallback:
        "Format is not JPEG/PNG/WebP; automatically switched to Re-encode mode.",
      riskGps: (lat, lng) => `GPS coordinates embedded (${lat}, ${lng})`,
      riskSerial: "Unique camera or device serial number detected",
      riskDevice: "Camera or phone model details detected",
      riskDate: "Capture or modification date & time stored",
      riskSoftware: "Editing software or author details stored",
      riskOtherTags: (count) => `${count} hidden metadata tag(s) found`,
      riskHiddenSegments: (count) =>
        `${count} hidden metadata block(s) found`,
    },
    map: {
      loading: "Loading GPS location map...",
      popupTitle: "GPS Location Detected",
      openGoogleMaps: "Open in Google Maps",
      privacyNote:
        "Anyone who receives the original photo can read these coordinates. Map tiles load from OpenStreetMap while your photo stays on your device.",
    },
    howItWorks: {
      title: "How It Works",
      subtitle:
        "Three quick steps to protect your privacy before sharing photos.",
      step1Title: "Select or Drop Photos",
      step1Desc:
        "Add one or dozens of JPEG, PNG, or WebP photos into the upload box above.",
      step2Title: "Check Hidden Data",
      step2Desc:
        "See whether your photo contains GPS coordinates on a map, phone model, or capture date.",
      step3Title: "Clean & Download",
      step3Desc:
        "Click Clean Photo and download individual files or bundle everything into a .ZIP.",
    },
    footer: {
      eyebrow: "100% Private on Your Device",
      desc: "Every inspection and cleanup runs directly inside your browser. Not a single photo is ever uploaded or stored on a server.",
      tagline: "Runs locally with zero uploads",
    },
    errors: {
      emptyFile: "The file is empty and contains no image data.",
      tooLarge: "File size exceeds the safe 50 MB limit per photo.",
      invalidMagic:
        "Invalid or corrupted file header. Only genuine JPEG, PNG, and WebP photos are supported.",
      skippedFiles: (names, hasMore) =>
        `Some files were skipped because they are not genuine JPEG/PNG/WebP images or exceed 50 MB: ${names}${hasMore ? ", ..." : ""}`,
      readError: "Failed to read the selected photo file.",
      sampleError: "Failed to generate the sample photo.",
      scrubError: "Failed to clean the photo.",
      zipError: "Failed to build the .ZIP archive.",
    },
  },
};

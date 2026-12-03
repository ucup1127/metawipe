"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Archive,
  ArrowRight,
  CheckCircle2,
  Eraser,
  ImagePlus,
  Layers,
  MapPin,
  ShieldCheck,
  Sparkles,
  Trash2,
  Upload,
} from "lucide-react";
import {
  formatBytes,
  validateImageMagicBytes,
  type ScrubMode,
} from "@/core/metadata-scrubber";
import {
  auditImageNonBlocking,
  runChunkedQueue,
  scrubImageNonBlocking,
} from "@/core/batch-processor";
import { generateSampleGpsPhoto } from "@/core/sample-photo";
import { TRANSLATIONS, type Locale } from "@/core/i18n";
import {
  FileAuditCard,
  type ManagedImageItem,
} from "@/components/FileAuditCard";

function buildCleanFileName(
  originalName: string,
  ext: string,
  locale: Locale
): string {
  const dotIdx = originalName.lastIndexOf(".");
  const base = dotIdx > 0 ? originalName.slice(0, dotIdx) : originalName;
  const suffix = locale === "id" ? "bersih" : "clean";
  return `${base}_${suffix}.${ext}`;
}

function triggerBlobDownload(blob: Blob, filename: string): void {
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement("a");
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  anchor.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

export function MetaWipeApp() {
  const [locale, setLocale] = useState<Locale>("id");
  const [items, setItems] = useState<ManagedImageItem[]>([]);
  const [scrubMode, setScrubMode] = useState<ScrubMode>("lossless");
  const [isDragging, setIsDragging] = useState<boolean>(false);
  const [isLoadingFiles, setIsLoadingFiles] = useState<boolean>(false);
  const [isBatchScrubbing, setIsBatchScrubbing] = useState<boolean>(false);
  const [isZipping, setIsZipping] = useState<boolean>(false);
  const [statusError, setStatusError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const workspaceRef = useRef<HTMLElement | null>(null);
  const itemsRef = useRef<ManagedImageItem[]>([]);

  const t = TRANSLATIONS[locale];

  // Restore saved locale preference cleanly on client
  useEffect(() => {
    try {
      const saved = window.localStorage.getItem("metawipe-locale");
      if (saved === "en" || saved === "id") {
        setLocale(saved);
        document.documentElement.lang = saved;
      }
    } catch {
      // Ignore storage access errors
    }
  }, []);

  const handleChangeLocale = useCallback((nextLocale: Locale) => {
    setLocale(nextLocale);
    setStatusError(null);
    try {
      window.localStorage.setItem("metawipe-locale", nextLocale);
      document.documentElement.lang = nextLocale;
    } catch {
      // Ignore storage access errors
    }
  }, []);

  useEffect(() => {
    itemsRef.current = items;
  }, [items]);

  // Strict memory cleanup on unmount
  useEffect(() => {
    return () => {
      for (const item of itemsRef.current) {
        URL.revokeObjectURL(item.previewUrl);
      }
    };
  }, []);

  const scrollToWorkspace = useCallback(() => {
    window.setTimeout(() => {
      workspaceRef.current?.scrollIntoView({
        behavior: "smooth",
        block: "start",
      });
    }, 80);
  }, []);

  const ingestFiles = useCallback(
    async (fileList: File[], options?: { scroll?: boolean }) => {
      if (fileList.length === 0) return;
      setStatusError(null);
      setIsLoadingFiles(true);

      const errDict = TRANSLATIONS[locale].errors;
      const rejectedNames: string[] = [];
      const created: ManagedImageItem[] = [];

      try {
        await runChunkedQueue(fileList, 3, async (file) => {
          const buffer = await file.arrayBuffer();
          const magic = validateImageMagicBytes(buffer);
          if (!magic.valid) {
            const reason =
              magic.errorCode === "empty"
                ? errDict.emptyFile
                : magic.errorCode === "too-large"
                  ? errDict.tooLarge
                  : errDict.invalidMagic;
            rejectedNames.push(`${file.name} (${reason})`);
            return;
          }

          const audit = await auditImageNonBlocking(buffer);
          const previewUrl = URL.createObjectURL(file);

          created.push({
            id: `${Date.now()}-${Math.random().toString(36).slice(2, 9)}`,
            file,
            previewUrl,
            buffer,
            audit,
            scrubResult: null,
            isScrubbing: false,
            error: null,
          });
        });

        if (rejectedNames.length > 0) {
          setStatusError(
            errDict.skippedFiles(
              rejectedNames.slice(0, 2).join("; "),
              rejectedNames.length > 2
            )
          );
        }

        if (created.length > 0) {
          setItems((prev) => [...created, ...prev]);
          if (options?.scroll) {
            scrollToWorkspace();
          }
        }
      } catch (err) {
        setStatusError(
          err instanceof Error ? err.message : errDict.readError
        );
      } finally {
        setIsLoadingFiles(false);
      }
    },
    [locale, scrollToWorkspace]
  );

  const handleLoadSamplePhoto = async (
    event?: React.MouseEvent<HTMLButtonElement>
  ) => {
    event?.stopPropagation();
    setStatusError(null);
    setIsLoadingFiles(true);
    try {
      const sampleFile = await generateSampleGpsPhoto();
      await ingestFiles([sampleFile], { scroll: true });
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : t.errors.sampleError
      );
      setIsLoadingFiles(false);
    }
  };

  const handleFileInputChange = async (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const files = event.target.files ? Array.from(event.target.files) : [];
    event.target.value = "";
    await ingestFiles(files, { scroll: true });
  };

  const handleDrop = async (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault();
    setIsDragging(false);
    const files = Array.from(event.dataTransfer.files);
    await ingestFiles(files, { scroll: true });
  };

  const handleScrubOne = useCallback(
    async (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
      if (!target) return;

      setItems((prev) =>
        prev.map((item) =>
          item.id === id ? { ...item, isScrubbing: true, error: null } : item
        )
      );

      try {
        const result = await scrubImageNonBlocking(target.buffer, scrubMode);
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? { ...item, isScrubbing: false, scrubResult: result }
              : item
          )
        );
      } catch (err) {
        setItems((prev) =>
          prev.map((item) =>
            item.id === id
              ? {
                  ...item,
                  isScrubbing: false,
                  error:
                    err instanceof Error
                      ? err.message
                      : TRANSLATIONS[locale].errors.scrubError,
                }
              : item
          )
        );
      }
    },
    [locale, scrubMode]
  );

  const handleScrubAll = useCallback(async () => {
    const pending = itemsRef.current.filter(
      (item) => !item.scrubResult || item.scrubResult.modeUsed !== scrubMode
    );
    if (pending.length === 0) return;

    setIsBatchScrubbing(true);
    setStatusError(null);

    try {
      await runChunkedQueue(pending, 3, async (item) => {
        await handleScrubOne(item.id);
      });
    } finally {
      setIsBatchScrubbing(false);
    }
  }, [handleScrubOne, scrubMode]);

  const handleDownloadOne = useCallback(
    (id: string) => {
      const target = itemsRef.current.find((item) => item.id === id);
      if (!target?.scrubResult) return;

      const blob = new Blob([target.scrubResult.outputBuffer], {
        type: target.scrubResult.outputMimeType,
      });
      const cleanName = buildCleanFileName(
        target.file.name,
        target.scrubResult.outputExtension,
        locale
      );
      triggerBlobDownload(blob, cleanName);
    },
    [locale]
  );

  const handleDownloadZip = useCallback(async () => {
    if (itemsRef.current.length === 0) return;
    setIsZipping(true);
    setStatusError(null);

    try {
      const pending = itemsRef.current.filter(
        (item) => !item.scrubResult || item.scrubResult.modeUsed !== scrubMode
      );
      if (pending.length > 0) {
        await runChunkedQueue(pending, 3, async (item) => {
          await handleScrubOne(item.id);
        });
      }

      const { default: JSZip } = await import("jszip");
      const zip = new JSZip();
      const usedNames = new Map<string, number>();

      for (const item of itemsRef.current) {
        if (!item.scrubResult) continue;
        let cleanName = buildCleanFileName(
          item.file.name,
          item.scrubResult.outputExtension,
          locale
        );

        const count = usedNames.get(cleanName) ?? 0;
        usedNames.set(cleanName, count + 1);
        if (count > 0) {
          const dotIdx = cleanName.lastIndexOf(".");
          cleanName =
            dotIdx > 0
              ? `${cleanName.slice(0, dotIdx)}_${count + 1}${cleanName.slice(dotIdx)}`
              : `${cleanName}_${count + 1}`;
        }

        zip.file(cleanName, item.scrubResult.outputBuffer);
      }

      const zipBlob = await zip.generateAsync({ type: "blob" });
      const zipFilename =
        locale === "id" ? "metawipe_foto_bersih.zip" : "metawipe_clean_photos.zip";
      triggerBlobDownload(zipBlob, zipFilename);
    } catch (err) {
      setStatusError(
        err instanceof Error ? err.message : t.errors.zipError
      );
    } finally {
      setIsZipping(false);
    }
  }, [handleScrubOne, locale, scrubMode, t.errors.zipError]);

  const handleRemoveOne = useCallback((id: string) => {
    setItems((prev) => {
      const target = prev.find((item) => item.id === id);
      if (target) {
        URL.revokeObjectURL(target.previewUrl);
      }
      return prev.filter((item) => item.id !== id);
    });
  }, []);

  const handleClearAll = useCallback(() => {
    for (const item of itemsRef.current) {
      URL.revokeObjectURL(item.previewUrl);
    }
    setItems([]);
    setStatusError(null);
  }, []);

  const stats = useMemo(() => {
    let riskCount = 0;
    let cleanCount = 0;
    let scrubbedCount = 0;
    let totalBytesRemoved = 0;

    for (const item of items) {
      if (item.scrubResult?.verification.verifiedClean) {
        cleanCount += 1;
      } else if (item.audit.riskLevel !== "CLEAN") {
        riskCount += 1;
      } else {
        cleanCount += 1;
      }

      if (item.scrubResult) {
        scrubbedCount += 1;
        totalBytesRemoved += item.scrubResult.bytesRemoved;
      }
    }

    return {
      totalFiles: items.length,
      riskCount,
      cleanCount,
      scrubbedCount,
      totalBytesRemoved,
    };
  }, [items]);

  return (
    <div className="min-h-screen flex flex-col bg-white text-[#0F172A] overflow-x-hidden">
      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp"
        onChange={handleFileInputChange}
        className="hidden"
      />

      {/* 1. Navbar Minimalis & Responsif Mobile-First */}
      <header className="sticky top-0 z-40 border-b border-slate-200/80 bg-white/90 backdrop-blur-md">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 px-4 py-3 sm:px-6 lg:px-8">
          <a href="#" className="flex items-center gap-2 shrink-0 group">
            <span className="flex h-9 w-9 items-center justify-center rounded-xl bg-[#0B192C] text-white transition group-hover:bg-[#1D63DC]">
              <svg
                viewBox="0 0 24 24"
                fill="none"
                aria-hidden="true"
                className="h-5 w-5"
              >
                <path
                  d="M4 6.5L12 3L20 6.5V12.5C20 17.2 16.6 20.6 12 22C7.4 20.6 4 17.2 4 12.5V6.5Z"
                  stroke="currentColor"
                  strokeWidth="2"
                />
                <path
                  d="M8.5 12H15.5M12 8.5V15.5"
                  stroke="#60A5FA"
                  strokeWidth="2"
                  strokeLinecap="square"
                />
              </svg>
            </span>
            <span className="text-sm sm:text-base font-extrabold tracking-tight uppercase text-[#0F172A]">
              METAWIPE
            </span>
          </a>

          <nav
            aria-label="Primary Navigation"
            className="hidden md:flex items-center gap-7 text-xs font-semibold text-slate-600"
          >
            <a href="#cara-kerja" className="transition hover:text-[#1D63DC]">
              {t.nav.howItWorks}
            </a>
            {items.length > 0 && (
              <a href="#hasil-audit" className="transition hover:text-[#1D63DC]">
                {t.nav.results}
              </a>
            )}
          </nav>

          {/* Right Controls: Language Switcher (ID | EN) + Sample CTA */}
          <div className="flex items-center gap-2 shrink-0">
            <div
              role="group"
              aria-label={t.nav.switchLanguageLabel}
              className="inline-flex min-h-[40px] items-center rounded-full border border-slate-200 bg-[#F1F5F9] p-1"
            >
              <button
                type="button"
                onClick={() => handleChangeLocale("id")}
                className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
                  locale === "id"
                    ? "bg-white text-[#0F172A] shadow-2xs"
                    : "text-slate-500 hover:text-[#0F172A]"
                }`}
              >
                ID
              </button>
              <button
                type="button"
                onClick={() => handleChangeLocale("en")}
                className={`rounded-full px-2.5 py-1 font-mono text-[11px] font-bold transition cursor-pointer ${
                  locale === "en"
                    ? "bg-white text-[#0F172A] shadow-2xs"
                    : "text-slate-500 hover:text-[#0F172A]"
                }`}
              >
                EN
              </button>
            </div>

            <button
              type="button"
              onClick={() => handleLoadSamplePhoto()}
              disabled={isLoadingFiles}
              className="inline-flex min-h-[40px] shrink-0 items-center justify-center gap-1.5 rounded-full bg-[#1D63DC] px-3 sm:px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#174EB0] disabled:opacity-50 cursor-pointer"
            >
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span className="sm:hidden">{t.nav.trySampleShort}</span>
              <span className="hidden sm:inline">{t.nav.trySample}</span>
            </button>
          </div>
        </div>
      </header>

      {/* 2. Hero Editorial Bersih dengan Watermark Responsif */}
      <section className="relative overflow-x-hidden bg-gradient-to-b from-[#E8F1FC] via-[#F4F8FD] to-white pt-10 sm:pt-14">
        <div
          aria-hidden="true"
          className="pointer-events-none select-none absolute inset-x-0 top-10 sm:top-6 flex justify-center overflow-hidden"
        >
          <span className="text-[3.5rem] sm:text-[6rem] lg:text-[10rem] font-black tracking-tighter uppercase leading-none text-blue-900/[0.06] whitespace-nowrap">
            METAWIPE
          </span>
        </div>

        <div className="relative z-10 mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-3xl text-center space-y-4">
            <h1 className="text-3xl sm:text-5xl font-extrabold tracking-tight uppercase text-[#0F172A] leading-[1.1]">
              {t.hero.headline}
            </h1>

            <p className="mx-auto max-w-xl text-sm sm:text-base text-[#475569] leading-relaxed">
              {t.hero.subheadline}
            </p>
          </div>

          {/* Dropzone Utama + 2 Floating Preview Cards (Hanya muncul di xl:) */}
          <div className="relative mt-8 sm:mt-11 grid grid-cols-1 gap-6 xl:grid-cols-12 xl:items-center">
            {/* Left Floating Card: Desktop Only */}
            <div className="hidden xl:flex xl:col-span-3 justify-end">
              <div className="w-full max-w-xs rounded-2xl border border-white bg-white/90 p-4 shadow-[0_18px_40px_rgba(15,23,42,0.07)] backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-bold uppercase tracking-wider text-rose-600">
                    <span className="h-2 w-2 rounded-full bg-rose-500" />
                    {t.hero.floatGpsTitle}
                  </span>
                  <span className="rounded-full bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-bold text-rose-700">
                    {t.hero.floatGpsBadge}
                  </span>
                </div>

                <div className="mt-3 flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-rose-50 border border-rose-100 text-rose-600">
                    <MapPin className="h-5 w-5" />
                  </div>
                  <div className="min-w-0 font-mono text-xs">
                    <p className="font-bold text-[#0F172A]">
                      -6.175392, 106.827153
                    </p>
                    <p className="text-[11px] text-slate-500 truncate">
                      {t.hero.floatGpsLocation}
                    </p>
                  </div>
                </div>

                <div className="mt-3 rounded-xl bg-[#F1F5F9] px-3 py-2 text-[11px] text-slate-600 flex items-center justify-between">
                  <span>{t.hero.floatGpsDevice}</span>
                  <span className="text-rose-600 font-semibold">
                    {t.hero.floatGpsVisible}
                  </span>
                </div>
              </div>
            </div>

            {/* Center Glass-White Dropzone Card */}
            <div className="xl:col-span-6 mx-auto w-full max-w-2xl">
              <div
                role="button"
                tabIndex={0}
                onClick={() => fileInputRef.current?.click()}
                onKeyDown={(e) => {
                  if (e.key === "Enter" || e.key === " ") {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                className={`group relative rounded-3xl border bg-white/95 p-6 sm:p-9 text-center backdrop-blur-xl transition duration-200 cursor-pointer ${
                  isDragging
                    ? "border-[#1D63DC] ring-4 ring-[#1D63DC]/15 shadow-[0_24px_60px_rgba(29,99,220,0.16)]"
                    : "border-slate-200/90 shadow-[0_20px_50px_rgba(15,23,42,0.08)] hover:border-[#1D63DC]/50"
                }`}
              >
                <div className="mx-auto mb-4 flex h-14 w-14 items-center justify-center rounded-2xl bg-[#EFF6FF] border border-blue-100 text-[#1D63DC]">
                  {isLoadingFiles ? (
                    <Layers className="h-6 w-6 animate-pulse" />
                  ) : (
                    <Upload className="h-6 w-6" />
                  )}
                </div>

                <h2 className="text-lg sm:text-xl font-extrabold tracking-tight text-[#0F172A]">
                  {isLoadingFiles ? t.hero.dropLoading : t.hero.dropTitle}
                </h2>
                <p className="mx-auto mt-2 max-w-md text-xs sm:text-sm text-[#475569]">
                  {t.hero.dropDesc}
                </p>

                <div className="mt-6 flex flex-col sm:flex-row items-center justify-center gap-3">
                  <span className="inline-flex w-full sm:w-auto min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#1D63DC] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition group-hover:bg-[#174EB0]">
                    <ImagePlus className="h-4 w-4" />
                    {t.hero.selectPhotos}
                  </span>

                  <button
                    type="button"
                    onClick={(e) => handleLoadSamplePhoto(e)}
                    disabled={isLoadingFiles}
                    className="inline-flex w-full sm:w-auto min-h-[42px] items-center justify-center gap-2 rounded-full border border-slate-200 bg-[#F8FAFC] px-5 py-2.5 text-xs font-bold text-[#0F172A] transition hover:border-[#1D63DC]/40 hover:bg-[#EFF6FF] hover:text-[#1D63DC] disabled:opacity-50 cursor-pointer"
                  >
                    <Sparkles className="h-3.5 w-3.5 text-[#1D63DC]" />
                    {t.hero.trySample}
                  </button>
                </div>
              </div>
            </div>

            {/* Right Floating Card: Desktop Only */}
            <div className="hidden xl:flex xl:col-span-3 justify-start">
              <div className="w-full max-w-xs rounded-2xl border border-white bg-white/90 p-4 shadow-[0_18px_40px_rgba(15,23,42,0.07)] backdrop-blur-md">
                <div className="flex items-center justify-between border-b border-slate-100 pb-2.5">
                  <span className="text-[11px] font-bold uppercase tracking-wider text-[#1D63DC]">
                    {t.hero.floatCleanTitle}
                  </span>
                  <span className="font-mono text-xs font-bold text-emerald-700">
                    -42.8 KB
                  </span>
                </div>

                <div className="mt-3 space-y-2 text-[11px]">
                  <div className="flex items-center justify-between rounded-lg bg-rose-50/80 px-2.5 py-1.5 text-rose-800">
                    <span>{t.hero.floatCleanGps}</span>
                    <span className="font-bold">{t.hero.floatCleanRemoved}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-rose-50/80 px-2.5 py-1.5 text-rose-800">
                    <span>{t.hero.floatCleanDevice}</span>
                    <span className="font-bold">{t.hero.floatCleanRemoved}</span>
                  </div>
                  <div className="flex items-center justify-between rounded-lg bg-emerald-50 px-2.5 py-1.5 text-emerald-800">
                    <span>{t.hero.floatCleanSharpness}</span>
                    <span className="font-bold">{t.hero.floatCleanOriginal}</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {statusError && (
            <div className="mx-auto mt-5 max-w-2xl rounded-2xl border border-rose-200 bg-rose-50 px-4 py-3 text-center text-xs font-semibold text-rose-700">
              {statusError}
            </div>
          )}
        </div>

        {/* Transisi Geometris Bawah Hero */}
        <div className="relative mt-10 sm:mt-14">
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
            <div className="grid grid-cols-1 items-end gap-4 md:grid-cols-12">
              <div className="hidden md:flex md:col-span-3 flex-col items-start pb-5">
                <span className="font-mono text-2xl font-extrabold text-[#0F172A]">
                  {t.hero.statQualityValue}
                </span>
                <span className="text-xs font-semibold text-[#475569]">
                  {t.hero.statQualityLabel}
                </span>
              </div>

              <div className="md:col-span-6">
                <div className="hero-trapezoid-tab mx-auto flex flex-wrap items-center justify-center gap-3 bg-white px-6 sm:px-10 pt-5 pb-4 shadow-[0_-12px_30px_rgba(15,23,42,0.05)]">
                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full bg-[#0B192C] px-5 py-2 text-xs font-bold text-white transition hover:bg-[#1D63DC] cursor-pointer"
                  >
                    {t.hero.uploadBtn}
                    <ArrowRight className="h-3.5 w-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => handleLoadSamplePhoto()}
                    disabled={isLoadingFiles}
                    className="inline-flex min-h-[40px] items-center gap-1.5 rounded-full border border-slate-200 bg-[#F1F5F9] px-5 py-2 text-xs font-bold text-[#0F172A] transition hover:border-[#1D63DC] hover:text-[#1D63DC] cursor-pointer"
                  >
                    {t.hero.trySample}
                  </button>
                </div>
              </div>

              <div className="hidden md:flex md:col-span-3 flex-col items-end text-right pb-5">
                <span className="font-mono text-2xl font-extrabold text-[#1D63DC]">
                  {t.hero.statUploadValue}
                </span>
                <span className="text-xs font-semibold text-[#475569]">
                  {t.hero.statUploadLabel}
                </span>
              </div>
            </div>
          </div>

          <div className="h-2 w-full bg-white" />
        </div>
      </section>

      {/* 3. Workspace Hasil Audit & Pembersihan */}
      {items.length > 0 && (
        <section
          id="hasil-audit"
          ref={workspaceRef}
          className="scroll-mt-20 bg-white py-8 sm:py-12"
        >
          <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8 space-y-6">
            {/* Control Bar Responsif */}
            <div className="rounded-3xl border border-slate-200 bg-[#F8FAFC] p-5 sm:p-6 space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center lg:justify-between gap-4">
                <div className="space-y-1">
                  <h2 className="text-xl sm:text-2xl font-extrabold tracking-tight uppercase text-[#0F172A]">
                    {t.workspace.titlePrefix} ({stats.totalFiles})
                  </h2>
                  <p className="text-xs sm:text-sm text-[#475569]">
                    {stats.riskCount > 0
                      ? t.workspace.riskDesc(stats.riskCount)
                      : t.workspace.allCleanDesc}
                    {stats.totalBytesRemoved > 0 &&
                      t.workspace.removedDesc(
                        formatBytes(stats.totalBytesRemoved)
                      )}
                  </p>
                </div>

                <div className="flex flex-col sm:flex-row sm:items-center gap-2">
                  <span className="text-xs font-semibold text-slate-600">
                    {t.workspace.modeLabel}
                  </span>
                  <div
                    role="group"
                    aria-label="Scrub Mode"
                    className="grid grid-cols-2 rounded-full border border-slate-200 bg-white p-1"
                  >
                    <button
                      type="button"
                      onClick={() => setScrubMode("lossless")}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                        scrubMode === "lossless"
                          ? "bg-[#0B192C] text-white"
                          : "text-slate-600 hover:text-[#0F172A]"
                      }`}
                    >
                      {t.workspace.modeLossless}
                    </button>
                    <button
                      type="button"
                      onClick={() => setScrubMode("canvas")}
                      className={`rounded-full px-3.5 py-1.5 text-xs font-bold transition cursor-pointer ${
                        scrubMode === "canvas"
                          ? "bg-[#0B192C] text-white"
                          : "text-slate-600 hover:text-[#0F172A]"
                      }`}
                    >
                      {t.workspace.modeCanvas}
                    </button>
                  </div>
                </div>
              </div>

              <div className="flex flex-col sm:flex-row sm:items-center gap-3 border-t border-slate-200 pt-4">
                <button
                  type="button"
                  disabled={isBatchScrubbing || isZipping}
                  onClick={handleScrubAll}
                  className="inline-flex w-full sm:w-auto min-h-[42px] items-center justify-center gap-2 rounded-full bg-[#1D63DC] px-6 py-2.5 text-xs font-bold text-white shadow-sm transition hover:bg-[#174EB0] disabled:opacity-50 cursor-pointer"
                >
                  <Eraser className="h-4 w-4" />
                  {isBatchScrubbing
                    ? t.workspace.scrubbingAll
                    : t.workspace.scrubAll}
                </button>

                <button
                  type="button"
                  disabled={isZipping || isBatchScrubbing}
                  onClick={handleDownloadZip}
                  className="inline-flex w-full sm:w-auto min-h-[42px] items-center justify-center gap-2 rounded-full border border-slate-300 bg-white px-5 py-2.5 text-xs font-bold text-[#0F172A] transition hover:border-[#1D63DC] hover:text-[#1D63DC] disabled:opacity-50 cursor-pointer"
                >
                  <Archive className="h-4 w-4" />
                  {isZipping ? t.workspace.zipping : t.workspace.downloadZip}
                </button>

                <button
                  type="button"
                  onClick={handleClearAll}
                  className="inline-flex w-full sm:w-auto min-h-[42px] items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-white px-4 py-2.5 text-xs font-bold text-slate-600 transition hover:border-rose-200 hover:bg-rose-50 hover:text-rose-600 cursor-pointer sm:ml-auto"
                >
                  <Trash2 className="h-4 w-4" />
                  {t.workspace.clearAll}
                </button>
              </div>
            </div>

            {/* Grid Kartu Hasil: 1 kolom di mobile, 2 kolom di desktop */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-4 items-start">
              {items.map((item) => (
                <FileAuditCard
                  key={item.id}
                  item={item}
                  activeMode={scrubMode}
                  locale={locale}
                  onScrubOne={handleScrubOne}
                  onDownloadOne={handleDownloadOne}
                  onRemoveOne={handleRemoveOne}
                />
              ))}
            </div>
          </div>
        </section>
      )}

      {/* 4. Section 1: Cara Kerja / How It Works */}
      <section
        id="cara-kerja"
        className="scroll-mt-20 border-t border-slate-200/80 bg-[#F8FAFC] py-14 sm:py-16"
      >
        <div className="mx-auto max-w-7xl px-4 sm:px-6 lg:px-8">
          <div className="mx-auto max-w-2xl text-center space-y-2 mb-10">
            <h2 className="text-2xl sm:text-3xl font-extrabold tracking-tight uppercase text-[#0F172A]">
              {t.howItWorks.title}
            </h2>
            <p className="text-sm text-[#475569]">{t.howItWorks.subtitle}</p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-5">
            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#EFF6FF] font-mono text-sm font-extrabold text-[#1D63DC]">
                1
              </span>
              <h3 className="text-base font-bold text-[#0F172A]">
                {t.howItWorks.step1Title}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#475569]">
                {t.howItWorks.step1Desc}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#EFF6FF] font-mono text-sm font-extrabold text-[#1D63DC]">
                2
              </span>
              <h3 className="text-base font-bold text-[#0F172A]">
                {t.howItWorks.step2Title}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#475569]">
                {t.howItWorks.step2Desc}
              </p>
            </div>

            <div className="rounded-2xl border border-slate-200 bg-white p-6 space-y-2.5">
              <span className="inline-flex h-9 w-9 items-center justify-center rounded-full bg-[#EFF6FF] font-mono text-sm font-extrabold text-[#1D63DC]">
                3
              </span>
              <h3 className="text-base font-bold text-[#0F172A]">
                {t.howItWorks.step3Title}
              </h3>
              <p className="text-xs sm:text-sm leading-relaxed text-[#475569]">
                {t.howItWorks.step3Desc}
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. Section 2: Deep Navy Anchor Footer (#0B192C) */}
      <footer className="relative bg-[#0B192C] text-white mt-auto">
        <div className="mx-auto max-w-7xl px-4 py-12 sm:px-6 lg:px-8">
          <div className="flex flex-col md:flex-row md:items-center md:justify-between gap-6">
            <div className="space-y-2 max-w-xl">
              <div className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-[#60A5FA]">
                <ShieldCheck className="h-4 w-4" />
                {t.footer.eyebrow}
              </div>
              <p className="text-sm leading-relaxed text-slate-300">
                {t.footer.desc}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs font-mono shrink-0">
              <a
                href="https://github.com/metawipe/metawipe"
                target="_blank"
                rel="noopener noreferrer"
                className="text-slate-300 transition hover:text-white"
              >
                GitHub
              </a>
              <a
                href="https://luthfiyusuf.me"
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 rounded-full border border-slate-700 bg-[#0F172A] px-4 py-2 font-semibold text-blue-300 transition hover:border-blue-400 hover:text-white"
              >
                luthfiyusuf.me
                <ArrowRight className="h-3 w-3" />
              </a>
            </div>
          </div>

          <div className="mt-8 border-t border-slate-800 pt-5 flex items-center justify-between text-xs text-slate-400">
            <span className="font-bold text-white">METAWIPE</span>
            <span className="inline-flex items-center gap-1.5">
              <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
              {t.footer.tagline}
            </span>
          </div>
        </div>
      </footer>
    </div>
  );
}

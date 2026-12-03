"use client";

import dynamic from "next/dynamic";
import { useMemo, useState } from "react";
import {
  AlertTriangle,
  BarChart3,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Download,
  Eraser,
  MapPin,
  ShieldAlert,
  ShieldCheck,
  Table2,
  Trash2,
} from "lucide-react";
import {
  formatBytes,
  type MetadataAuditResult,
  type PrivacyRiskLevel,
  type ScrubMode,
  type ScrubResult,
} from "@/core/metadata-scrubber";
import { TRANSLATIONS, type Locale } from "@/core/i18n";

const DynamicGpsLeakMap = dynamic(() => import("@/components/GpsLeakMap"), {
  ssr: false,
  loading: () => (
    <div className="flex h-60 sm:h-64 w-full items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 font-mono text-xs text-slate-500">
      ...
    </div>
  ),
});

export interface ManagedImageItem {
  id: string;
  file: File;
  previewUrl: string;
  buffer: ArrayBuffer;
  audit: MetadataAuditResult;
  scrubResult: ScrubResult | null;
  isScrubbing: boolean;
  error: string | null;
}

interface FileAuditCardProps {
  item: ManagedImageItem;
  activeMode: ScrubMode;
  locale: Locale;
  onScrubOne: (id: string) => void;
  onDownloadOne: (id: string) => void;
  onRemoveOne: (id: string) => void;
}

type DetailTab = "map" | "tags" | "diff";

function RiskBadge({
  level,
  isCleanAfterScrub,
  locale,
}: {
  level: PrivacyRiskLevel;
  isCleanAfterScrub: boolean;
  locale: Locale;
}) {
  const c = TRANSLATIONS[locale].card;

  if (isCleanAfterScrub) {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
        <ShieldCheck className="h-3 w-3 text-emerald-600" />
        {c.badgeClean}
      </span>
    );
  }

  if (level === "HIGH") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-rose-700">
        <ShieldAlert className="h-3 w-3 text-rose-600" />
        {c.badgeHigh}
      </span>
    );
  }

  if (level === "MEDIUM") {
    return (
      <span className="inline-flex items-center gap-1 rounded-full border border-amber-200 bg-amber-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-amber-800">
        <AlertTriangle className="h-3 w-3 text-amber-600" />
        {c.badgeMedium}
      </span>
    );
  }

  return (
    <span className="inline-flex items-center gap-1 rounded-full border border-emerald-200 bg-emerald-50 px-2.5 py-0.5 font-mono text-[10px] font-bold uppercase tracking-wider text-emerald-700">
      <CheckCircle2 className="h-3 w-3 text-emerald-600" />
      {c.badgeSafe}
    </span>
  );
}

function getLocalizedPrimaryRisk(
  audit: MetadataAuditResult,
  locale: Locale
): string | null {
  const c = TRANSLATIONS[locale].card;
  const sig = audit.riskSignals;

  if (audit.gps) {
    return c.riskGps(audit.gps.latitude.toFixed(5), audit.gps.longitude.toFixed(5));
  }
  if (sig.hasSerial) return c.riskSerial;
  if (sig.hasDevice) return c.riskDevice;
  if (sig.hasDate) return c.riskDate;
  if (sig.hasSoftware) return c.riskSoftware;
  if (audit.totalTags > 0) return c.riskOtherTags(audit.totalTags);
  if (sig.hiddenSegmentCount > 0) {
    return c.riskHiddenSegments(sig.hiddenSegmentCount);
  }
  return null;
}

export function FileAuditCard({
  item,
  activeMode,
  locale,
  onScrubOne,
  onDownloadOne,
  onRemoveOne,
}: FileAuditCardProps) {
  const [expanded, setExpanded] = useState<boolean>(false);
  const [activeTab, setActiveTab] = useState<DetailTab>(
    item.audit.gps ? "map" : "tags"
  );
  const [tagFilter, setTagFilter] = useState<string>("");

  const c = TRANSLATIONS[locale].card;
  const { audit, scrubResult } = item;
  const isCleanVerified = Boolean(scrubResult?.verification.verifiedClean);
  const modeOutdated = Boolean(scrubResult && scrubResult.modeUsed !== activeMode);

  const primaryRisk = getLocalizedPrimaryRisk(audit, locale);

  const filteredTags = useMemo(() => {
    const query = tagFilter.trim().toLowerCase();
    if (!query) return audit.tags;
    return audit.tags.filter(
      (tag) =>
        tag.key.toLowerCase().includes(query) ||
        tag.value.toLowerCase().includes(query) ||
        tag.category.toLowerCase().includes(query)
    );
  }, [audit.tags, tagFilter]);

  return (
    <article className="flex flex-col overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs transition duration-200 hover:shadow-[0_14px_34px_rgba(15,23,42,0.06)]">
      {/* Main Card Body */}
      <div className="p-4 sm:p-5 space-y-4">
        <div className="flex items-start gap-3.5 min-w-0">
          {/* Fixed-dimension thumbnail to eliminate CLS */}
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-slate-200 bg-slate-100">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img
              src={item.previewUrl}
              alt={item.file.name}
              width={64}
              height={64}
              className="h-16 w-16 object-cover"
            />
            <span className="absolute bottom-1 right-1 rounded bg-[#0B192C]/85 px-1.5 py-0.5 font-mono text-[9px] font-bold uppercase text-white">
              {audit.format === "other" ? "IMG" : audit.format}
            </span>
          </div>

          <div className="min-w-0 flex-1 space-y-1">
            <div className="flex items-start justify-between gap-2">
              <h3 className="truncate text-sm font-bold text-[#0F172A]">
                {item.file.name}
              </h3>
              <button
                type="button"
                onClick={() => onRemoveOne(item.id)}
                aria-label={`Remove ${item.file.name}`}
                className="shrink-0 rounded-full p-1.5 text-slate-400 transition hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
              >
                <Trash2 className="h-4 w-4" />
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <RiskBadge
                level={audit.riskLevel}
                isCleanAfterScrub={isCleanVerified}
                locale={locale}
              />
              {audit.gps && !isCleanVerified && (
                <span className="inline-flex items-center gap-1 rounded-full border border-rose-200 bg-rose-50 px-2 py-0.5 font-mono text-[10px] font-semibold text-rose-700">
                  <MapPin className="h-3 w-3" />
                  {c.gpsBadge}
                </span>
              )}
            </div>

            <div className="flex flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs text-slate-600 pt-0.5">
              {scrubResult ? (
                <span className="font-semibold text-[#1D63DC]">
                  {formatBytes(scrubResult.originalSize)} →{" "}
                  {formatBytes(scrubResult.scrubbedSize)}{" "}
                  <span className="font-normal text-emerald-700">
                    (-{formatBytes(scrubResult.bytesRemoved)})
                  </span>
                </span>
              ) : (
                <span>{formatBytes(audit.fileSize)}</span>
              )}

              <span className="text-slate-400">•</span>

              <span>
                {scrubResult
                  ? c.tagsRemaining(scrubResult.verification.remainingTags)
                  : c.tagsFound(audit.totalTags)}
              </span>
            </div>
          </div>
        </div>

        {primaryRisk && !isCleanVerified && (
          <p className="rounded-xl bg-[#F8FAFC] border border-slate-100 px-3 py-2 text-xs text-slate-600">
            {primaryRisk}
          </p>
        )}

        {scrubResult?.fallbackReason && (
          <p className="text-[11px] font-mono text-amber-700">
            {c.canvasFallback}
          </p>
        )}

        {item.error && (
          <p className="rounded-xl bg-rose-50 border border-rose-200 px-3 py-2 text-xs font-medium text-rose-700">
            {item.error}
          </p>
        )}

        {/* Responsive Action Buttons */}
        <div className="flex flex-col sm:flex-row sm:items-center gap-2 pt-1">
          {(!scrubResult || modeOutdated) && (
            <button
              type="button"
              disabled={item.isScrubbing}
              onClick={() => onScrubOne(item.id)}
              className="inline-flex w-full sm:w-auto min-h-[40px] items-center justify-center gap-1.5 rounded-full bg-[#1D63DC] px-4 py-2 text-xs font-bold text-white shadow-xs transition hover:bg-[#174EB0] disabled:opacity-50 cursor-pointer"
            >
              <Eraser className="h-3.5 w-3.5" />
              {item.isScrubbing
                ? c.scrubbingBtn
                : modeOutdated
                  ? c.rescrubBtn
                  : c.scrubBtn}
            </button>
          )}

          {scrubResult && (
            <button
              type="button"
              onClick={() => onDownloadOne(item.id)}
              className="inline-flex w-full sm:w-auto min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-emerald-300 bg-emerald-50 px-4 py-2 text-xs font-bold text-emerald-800 transition hover:bg-emerald-100 cursor-pointer"
            >
              <Download className="h-3.5 w-3.5" />
              {c.downloadBtn}
            </button>
          )}

          <button
            type="button"
            onClick={() => setExpanded((v) => !v)}
            className="inline-flex w-full sm:w-auto min-h-[40px] items-center justify-center gap-1.5 rounded-full border border-slate-200 bg-[#F8FAFC] px-4 py-2 text-xs font-semibold text-slate-700 transition hover:border-slate-300 hover:bg-slate-100 cursor-pointer sm:ml-auto"
          >
            {expanded ? (
              <>
                {c.hideDetail} <ChevronUp className="h-3.5 w-3.5" />
              </>
            ) : (
              <>
                {audit.gps ? c.viewMapDetail : c.viewDetail}{" "}
                <ChevronDown className="h-3.5 w-3.5" />
              </>
            )}
          </button>
        </div>
      </div>

      {/* Collapsible Technical Details & GPS Map Drawer */}
      {expanded && (
        <div className="border-t border-slate-200 bg-[#F8FAFC] p-4 sm:p-5 space-y-4">
          <div className="flex flex-wrap items-center gap-1.5 border-b border-slate-200 pb-3">
            {audit.gps && (
              <button
                type="button"
                onClick={() => setActiveTab("map")}
                className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                  activeTab === "map"
                    ? "bg-[#1D63DC] text-white"
                    : "bg-white text-slate-600 border border-slate-200 hover:text-[#0F172A]"
                }`}
              >
                <MapPin className="h-3.5 w-3.5" />
                {c.tabMap}
              </button>
            )}

            <button
              type="button"
              onClick={() => setActiveTab("tags")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === "tags"
                  ? "bg-[#1D63DC] text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:text-[#0F172A]"
              }`}
            >
              <Table2 className="h-3.5 w-3.5" />
              {c.tabTags} ({audit.totalTags})
            </button>

            <button
              type="button"
              onClick={() => setActiveTab("diff")}
              className={`inline-flex items-center gap-1.5 rounded-full px-3.5 py-1.5 text-xs font-semibold transition cursor-pointer ${
                activeTab === "diff"
                  ? "bg-[#1D63DC] text-white"
                  : "bg-white text-slate-600 border border-slate-200 hover:text-[#0F172A]"
              }`}
            >
              <BarChart3 className="h-3.5 w-3.5" />
              {c.tabDiff}
            </button>
          </div>

          {activeTab === "map" && audit.gps && (
            <DynamicGpsLeakMap
              gps={audit.gps}
              fileName={item.file.name}
              locale={locale}
            />
          )}

          {activeTab === "tags" && (
            <div className="space-y-3">
              {audit.tags.length > 0 ? (
                <>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <input
                      type="text"
                      value={tagFilter}
                      onChange={(e) => setTagFilter(e.target.value)}
                      placeholder={c.searchPlaceholder}
                      className="w-full sm:max-w-xs rounded-xl border border-slate-200 bg-white px-3 py-1.5 font-mono text-xs text-[#0F172A] placeholder:text-slate-400 focus:border-[#1D63DC] focus:outline-none"
                    />
                    <span className="font-mono text-[11px] text-slate-500">
                      {c.showingTags(filteredTags.length, audit.tags.length)}
                    </span>
                  </div>

                  <div className="max-h-64 overflow-auto rounded-xl border border-slate-200 bg-white">
                    <table className="w-full text-left font-mono text-xs">
                      <thead className="sticky top-0 border-b border-slate-200 bg-slate-50 text-[10px] font-bold uppercase text-slate-500">
                        <tr>
                          <th className="px-3 py-2">{c.colName}</th>
                          <th className="px-3 py-2">{c.colCategory}</th>
                          <th className="px-3 py-2">{c.colValue}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {filteredTags.map((tag) => (
                          <tr key={tag.key} className="hover:bg-slate-50/70">
                            <td className="px-3 py-2 font-semibold text-[#0F172A] whitespace-nowrap">
                              {tag.key}
                            </td>
                            <td className="px-3 py-2 text-slate-500 whitespace-nowrap">
                              {tag.category}
                            </td>
                            <td className="px-3 py-2 text-slate-700 break-all max-w-xs">
                              {tag.value}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </>
              ) : (
                <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-4 text-center text-xs text-emerald-800">
                  {c.noTags}
                </div>
              )}
            </div>
          )}

          {activeTab === "diff" && (
            <div className="space-y-3">
              {scrubResult ? (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="font-mono text-[10px] uppercase text-slate-400">
                        {c.beforeSize}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#0F172A]">
                        {formatBytes(scrubResult.originalSize)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-slate-200 bg-white p-3">
                      <p className="font-mono text-[10px] uppercase text-slate-400">
                        {c.afterSize}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-[#1D63DC]">
                        {formatBytes(scrubResult.scrubbedSize)}
                      </p>
                    </div>
                    <div className="rounded-xl border border-emerald-200 bg-emerald-50/70 p-3">
                      <p className="font-mono text-[10px] uppercase text-emerald-700">
                        {c.verificationLabel}
                      </p>
                      <p className="mt-0.5 font-mono text-sm font-bold text-emerald-800">
                        {scrubResult.verification.verifiedClean
                          ? c.zeroTagsLeft
                          : c.tagsLeftCount(scrubResult.verification.remainingTags)}
                      </p>
                    </div>
                  </div>

                  {scrubResult.removedSegments.length > 0 && (
                    <div className="rounded-xl border border-slate-200 bg-white p-3 space-y-1.5">
                      <p className="font-mono text-[10px] font-bold uppercase text-slate-500">
                        {c.removedSegmentsTitle(scrubResult.removedSegments.length)}
                      </p>
                      <div className="divide-y divide-slate-100 font-mono text-xs">
                        {scrubResult.removedSegments.map((seg) => (
                          <div
                            key={seg.id}
                            className="flex items-center justify-between gap-2 py-1.5"
                          >
                            <span className="text-slate-700 truncate">
                              {seg.markerOrChunk} — {seg.description}
                            </span>
                            <span className="shrink-0 font-semibold text-rose-600">
                              -{formatBytes(seg.length)}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              ) : (
                <div className="rounded-xl border border-slate-200 bg-white p-4 text-center text-xs text-slate-500">
                  {c.scrubFirstHint}
                </div>
              )}
            </div>
          )}
        </div>
      )}
    </article>
  );
}

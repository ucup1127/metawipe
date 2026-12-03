import {
  auditImageMetadata,
  scrubImageMetadata,
  type MetadataAuditResult,
  type ScrubResult,
} from "@/core/metadata-scrubber";

export type WorkerRequest =
  | { id: number; type: "audit"; buffer: ArrayBuffer }
  | { id: number; type: "scrub-lossless"; buffer: ArrayBuffer };

export type WorkerResponse =
  | { id: number; ok: true; type: "audit"; result: MetadataAuditResult }
  | { id: number; ok: true; type: "scrub-lossless"; result: ScrubResult }
  | { id: number; ok: false; error: string };

self.addEventListener("message", async (event: MessageEvent<WorkerRequest>) => {
  const payload = event.data;

  try {
    if (payload.type === "audit") {
      const result = await auditImageMetadata(payload.buffer);
      const response: WorkerResponse = {
        id: payload.id,
        ok: true,
        type: "audit",
        result,
      };
      self.postMessage(response);
      return;
    }

    if (payload.type === "scrub-lossless") {
      const result = await scrubImageMetadata(payload.buffer, "lossless");
      const response: WorkerResponse = {
        id: payload.id,
        ok: true,
        type: "scrub-lossless",
        result,
      };
      self.postMessage(response, { transfer: [result.outputBuffer] });
    }
  } catch (err) {
    const response: WorkerResponse = {
      id: payload.id,
      ok: false,
      error:
        err instanceof Error
          ? err.message
          : "Gagal memproses metadata di background worker.",
    };
    self.postMessage(response);
  }
});

import {
  auditImageMetadata,
  scrubImageMetadata,
  type MetadataAuditResult,
  type ScrubMode,
  type ScrubResult,
} from "@/core/metadata-scrubber";
import type { WorkerRequest, WorkerResponse } from "@/workers/metadata.worker";

let sharedWorker: Worker | null = null;
let workerFailed = false;
let nextRequestId = 1;

interface PendingTask {
  resolve: (res: WorkerResponse) => void;
  reject: (err: Error) => void;
}

const pendingTasks = new Map<number, PendingTask>();

function getOrCreateWorker(): Worker | null {
  if (workerFailed || typeof window === "undefined" || typeof Worker === "undefined") {
    return null;
  }

  if (sharedWorker) {
    return sharedWorker;
  }

  try {
    const worker = new Worker(
      new URL("../workers/metadata.worker.ts", import.meta.url),
      { type: "module" }
    );

    worker.addEventListener("message", (event: MessageEvent<WorkerResponse>) => {
      const msg = event.data;
      const pending = pendingTasks.get(msg.id);
      if (!pending) return;
      pendingTasks.delete(msg.id);

      if (!msg.ok) {
        pending.reject(new Error(msg.error));
      } else {
        pending.resolve(msg);
      }
    });

    worker.addEventListener("error", () => {
      workerFailed = true;
      for (const [, pending] of pendingTasks) {
        pending.reject(new Error("Background worker error; falling back."));
      }
      pendingTasks.clear();
      sharedWorker?.terminate();
      sharedWorker = null;
    });

    sharedWorker = worker;
    return worker;
  } catch {
    workerFailed = true;
    return null;
  }
}

function yieldToMainThread(): Promise<void> {
  return new Promise((resolve) => {
    if (typeof window !== "undefined") {
      window.setTimeout(resolve, 0);
    } else {
      resolve();
    }
  });
}

function runInWorker(
  request: Omit<WorkerRequest, "id">,
  transferBuffer: ArrayBuffer
): Promise<WorkerResponse> {
  const worker = getOrCreateWorker();
  if (!worker) {
    return Promise.reject(new Error("Worker unavailable"));
  }

  const id = nextRequestId++;
  return new Promise<WorkerResponse>((resolve, reject) => {
    pendingTasks.set(id, { resolve, reject });
    const fullRequest: WorkerRequest = { ...request, id } as WorkerRequest;
    worker.postMessage(fullRequest, [transferBuffer]);
  });
}

export async function auditImageNonBlocking(
  buffer: ArrayBuffer
): Promise<MetadataAuditResult> {
  try {
    const copy = buffer.slice(0);
    const res = await runInWorker({ type: "audit", buffer: copy }, copy);
    if (res.ok && res.type === "audit") {
      return res.result;
    }
  } catch {
    // Graceful fallback to main thread with yield
  }

  await yieldToMainThread();
  return auditImageMetadata(buffer);
}

export async function scrubImageNonBlocking(
  buffer: ArrayBuffer,
  mode: ScrubMode
): Promise<ScrubResult> {
  if (mode === "lossless") {
    try {
      const copy = buffer.slice(0);
      const res = await runInWorker(
        { type: "scrub-lossless", buffer: copy },
        copy
      );
      if (res.ok && res.type === "scrub-lossless") {
        return res.result;
      }
    } catch {
      // Graceful fallback to main thread with yield
    }
  }

  await yieldToMainThread();
  return scrubImageMetadata(buffer, mode);
}

/**
 * Processes large batches (e.g. 20-50 high-res photos) using bounded concurrency
 * and explicit event-loop yields so UI animations remain responsive.
 */
export async function runChunkedQueue<T>(
  items: readonly T[],
  concurrency: number,
  task: (item: T, index: number) => Promise<void>
): Promise<void> {
  const limit = Math.max(1, Math.min(concurrency, items.length));
  let nextIndex = 0;

  async function workerLoop(): Promise<void> {
    while (nextIndex < items.length) {
      const current = nextIndex;
      nextIndex += 1;
      await task(items[current], current);
      await yieldToMainThread();
    }
  }

  const workers: Promise<void>[] = [];
  for (let i = 0; i < limit; i += 1) {
    workers.push(workerLoop());
  }
  await Promise.all(workers);
}

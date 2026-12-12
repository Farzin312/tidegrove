import type { PDFDocumentLoadingTask, PDFDocumentProxy, PDFWorker } from "pdfjs-dist";
import type { TextContent } from "pdfjs-dist/types/src/display/api";

class PdfReadError extends Error {}

async function extractPages(pdf: PDFDocumentProxy, maxText: number) {
  if (pdf.numPages > 1_500) throw new PdfReadError("Choose a PDF with at most 1,500 pages.");
  const pages: string[] = [];
  let total = 0;
  for (let number = 1; number <= pdf.numPages; number++) {
    const page = await pdf.getPage(number);
    const stream: ReadableStream<TextContent> = page.streamTextContent();
    const reader = stream.getReader();
    let text = "";
    try {
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        for (const item of value.items) {
          if (!("str" in item)) continue;
          const run = item.str + (item.hasEOL ? "\n" : "");
          total += run.length;
          if (total > maxText) {
            throw new PdfReadError(`Choose a portion with at most ${maxText.toLocaleString("en-US")} characters.`);
          }
          text += run;
        }
      }
    } finally {
      reader.releaseLock();
      page.cleanup();
    }
    pages.push(text);
  }
  return pages;
}

export async function readPdfPages(bytes: Uint8Array, signal: AbortSignal, maxText: number) {
  signal.throwIfAborted();
  let port: Worker | undefined;
  let worker: PDFWorker | undefined;
  let task: PDFDocumentLoadingTask | undefined;
  let stop!: (reason: unknown) => void;
  const stopped = new Promise<never>((_, reject) => { stop = reject; });
  const cancel = () => stop(signal.reason);
  signal.addEventListener("abort", cancel, { once: true });
  const timeout = setTimeout(() => stop(new PdfReadError("PDF reading timed out. Try a smaller portion.")), 120_000);
  try {
    const pdfjs = await Promise.race([import("pdfjs-dist/legacy/build/pdf.mjs"), stopped]);
    signal.throwIfAborted();
    // Each import owns one local worker. Never fall back to parsing on the UI thread.
    port = new Worker(new URL("pdfjs-dist/legacy/build/pdf.worker.min.mjs", import.meta.url), { type: "module" });
    port.onerror = () => stop(new PdfReadError("Couldn’t start the PDF reader. Reload or choose a text file."));
    worker = pdfjs.PDFWorker.create({ port, verbosity: 0 });
    task = pdfjs.getDocument({
      data: bytes, worker, stopAtErrors: true, disableFontFace: true,
      disableWorkerRendering: true, useWorkerFetch: false, useWasm: false,
    });
    const pdf = await Promise.race([task.promise, stopped]);
    return await Promise.race([extractPages(pdf, maxText), stopped]);
  } catch (reason) {
    signal.throwIfAborted();
    if (reason instanceof PdfReadError) throw reason;
    if (reason instanceof Error && reason.name === "PasswordException") {
      throw new PdfReadError("This PDF needs a password. Choose an unlocked copy.");
    }
    throw new PdfReadError("Couldn’t read this PDF. Try another copy with selectable text or export it as UTF-8 text.");
  } finally {
    clearTimeout(timeout);
    signal.removeEventListener("abort", cancel);
    // A blocked worker may never acknowledge destruction, so also terminate it directly.
    void task?.destroy().catch(() => {});
    worker?.destroy();
    port?.terminate();
  }
}

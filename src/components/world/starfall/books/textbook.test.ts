import { afterEach, describe, expect, it, vi } from "vitest";
import { readTextbook, splitTextbook } from "./textbook";
import { readPdfPages } from "./textbook-pdf";

afterEach(() => vi.unstubAllGlobals());

describe("textbook sections", () => {
  it("keeps a preface, adjacent headings, fenced code and the final page", () => {
    const text = "Preface\r\nChapter 1. Air\n# First\n## Second\n~~~md\n# Example\n~~~\n\fUnit IV\nEnd.";
    const sections = splitTextbook(text);
    expect(sections.map(s => s.title)).toEqual([
      "Page 1", "Page 1 · Chapter 1. Air", "Page 1 · First", "Page 1 · Second", "Page 2 · Unit IV",
    ]);
    expect(sections.map(s => s.text).join("")).toBe(text.replace("\r\n", "\n").replace("\f", ""));
  });

  it("recognizes underlined Markdown titles and preserves both lines", () => {
    const source = "Intro\n\nOceans\n======\nWater\n\nTides\n-----\nMoon";
    const sections = splitTextbook(source);
    expect(sections.map(s => s.title)).toEqual(["Reading", "Oceans", "Tides"]);
    expect(sections.map(s => s.text).join("")).toBe(source);
  });

  it("shortens only the label and never splits a surrogate pair", () => {
    const text = "# " + "a".repeat(99) + "🪐\t\u202eMoon\n" + "x".repeat(5_999) + "🪐".repeat(6_001);
    const parts = splitTextbook(text);
    expect(parts.map(s => s.text).join("")).toBe(text);
    expect(parts[1].title).toMatch(/Part 2$/);
    for (const { title, text } of parts) {
      expect(title.length).toBeLessThanOrEqual(100);
      expect(title).not.toMatch(/[\p{Cc}\p{Cf}\p{Cs}]/u);
      expect(text.length).toBeLessThanOrEqual(6_000);
      expect(text).not.toMatch(/\p{Cs}/u);
    }
    expect(splitTextbook("# A\u202e\tB")[0].title).toBe("A B");
  });

  it("prefers paragraphs and preserves the rest of a large input", () => {
    const paragraph = "A word. ".repeat(600) + "\n\n";
    const text = paragraph.repeat(800);
    const sections = splitTextbook(text);
    expect(sections[0].text).toBe(paragraph);
    expect(sections.map(s => s.text).join("")).toBe(text);
  });

  it("rejects overflow instead of returning a truncated book", () => {
    expect(() => splitTextbook("x".repeat(4_000_001))).toThrow("4,000,000");
    expect(() => splitTextbook("# A\n".repeat(2_001))).toThrow("2,000 sections");
    expect(() => splitTextbook(" \n\t")).toThrow(/no text/);
  });
});

describe("local files", () => {
  const signal = new AbortController().signal;

  it.each(["TXT", "md", "markdown"])("reads UTF-8 %s as inert text", async ext => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const source = "# Café\n[link](https://example.org)\n";
    const file = new File([source], "Notes." + ext);
    await expect(readTextbook(file, signal)).resolves.toEqual([{ title: "Café", text: source }]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("rejects binary, invalid UTF-8, empty, unsupported and oversized files", async () => {
    await expect(readTextbook(new File(["\0"], "bad.txt"), signal)).rejects.toThrow("UTF-8");
    await expect(readTextbook(new File([new Uint8Array([255])], "bad.md"), signal)).rejects.toThrow("UTF-8");
    await expect(readTextbook(new File([], "empty.txt"), signal)).rejects.toThrow("empty");
    await expect(readTextbook(new File(["hi"], "book.doc"), signal)).rejects.toThrow("TXT");
    for (const [ext, limit] of [["txt", 8], ["pdf", 64]] as const) {
      const file = { name: "book." + ext, size: limit * 1024 * 1024 + 1 } as File;
      await expect(readTextbook(file, signal)).rejects.toThrow(limit + " MiB");
    }
  });

  it("cancels a pending file read and refuses pre-aborted work", async () => {
    const cancel = vi.fn();
    const file = new File(["x"], "file.txt");
    vi.spyOn(file, "stream").mockReturnValue(new ReadableStream({ cancel }));
    const controller = new AbortController();
    const reading = readTextbook(file, controller.signal);
    controller.abort();
    await expect(reading).rejects.toMatchObject({ name: "AbortError" });
    expect(cancel).toHaveBeenCalledOnce();
    await expect(readTextbook(file, controller.signal)).rejects.toMatchObject({ name: "AbortError" });
  });
});

// A minimal ASCII PDF with a real cross-reference table and one text run per page.
function pdfBytes(...pages: string[]) {
  const objects = [
    "<< /Type /Catalog /Pages 2 0 R >>",
    `<< /Type /Pages /Kids [${pages.map((_, i) => (4 + i * 2) + " 0 R").join(" ")}] /Count ${pages.length} >>`,
    "<< /Type /Font /Subtype /Type1 /BaseFont /Helvetica >>",
  ];
  for (const text of pages) {
    const content = `BT /F1 12 Tf 30 50 Td (${text}) Tj ET`;
    objects.push(
      `<< /Type /Page /Parent 2 0 R /MediaBox [0 0 300 300] /Resources << /Font << /F1 3 0 R >> >> /Contents ${objects.length + 2} 0 R >>`,
      `<< /Length ${content.length} >>\nstream\n${content}\nendstream`,
    );
  }
  let pdf = "%PDF-1.4\n";
  let xref = `xref\n0 ${objects.length + 1}\n0000000000 65535 f \n`;
  objects.forEach((object, i) => {
    xref += String(pdf.length).padStart(10, "0") + " 00000 n \n";
    pdf += `${i + 1} 0 obj\n${object}\nendobj\n`;
  });
  return new TextEncoder().encode(pdf + xref + `trailer\n<< /Size ${objects.length + 1} /Root 1 0 R >>\nstartxref\n${pdf.length}\n%%EOF`);
}

// Run PDF.js's actual worker protocol over a local channel in Vitest's Node environment.
async function installWorker() {
  const path = "pdfjs-dist/legacy/build/pdf.worker.min.mjs";
  const { WorkerMessageHandler } = await import(path);
  const terminate = vi.fn();
  vi.stubGlobal("Worker", class {
    constructor() {
      const { port1, port2 } = new MessageChannel();
      port1.start();
      port2.start();
      WorkerMessageHandler.initializeFromPort(port2);
      return Object.assign(port1, { terminate() { terminate(); port1.close(); port2.close(); } });
    }
  });
  return terminate;
}

describe("PDF text extraction", () => {
  const signal = new AbortController().signal;
  it("reads every page with PDF.js and releases the worker", async () => {
    const terminate = await installWorker();
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const file = new File([pdfBytes("First page", "Last page")], "local.PDF");
    await expect(readTextbook(file, signal)).resolves.toEqual([
      { title: "Page 1–2", text: "First page\nLast page" },
    ]);
    expect(fetch).not.toHaveBeenCalled();
    expect(terminate).toHaveBeenCalledOnce();
  });

  it("reports missing pages and extracted text overflow instead of returning partial results", async () => {
    const terminate = await installWorker();
    await expect(readTextbook(new File([pdfBytes("First", "", "Last")], "mixed.pdf"), signal)).resolves.toEqual([
      { title: "Page 1", text: "First", omittedPages: [2] }, { title: "Page 3", text: "Last" },
    ]);
    await expect(readPdfPages(pdfBytes("First", "Last"), signal, 8)).rejects.toThrow("8 characters");
    await expect(readPdfPages(new Uint8Array([1]), signal, 100)).rejects.toThrow("Couldn’t read this PDF");
    expect(terminate).toHaveBeenCalledTimes(3);
  });

  it("fails cleanly if the local worker cannot start", async () => {
    const terminate = vi.fn();
    vi.stubGlobal("Worker", class extends EventTarget {
      terminate = terminate;
      onerror?: () => void;
      postMessage() { this.onerror?.(); }
    });
    await expect(readPdfPages(pdfBytes("Page"), signal, 100)).rejects.toThrow("start the PDF reader");
    expect(terminate).toHaveBeenCalledOnce();
  });

  it("terminates even a worker stuck before its first reply", async () => {
    const controller = new AbortController();
    const terminate = vi.fn();
    vi.stubGlobal("Worker", class extends EventTarget {
      terminate = terminate;
      postMessage() { controller.abort(); }
    });
    await expect(readPdfPages(pdfBytes("Page"), controller.signal, 100)).rejects.toMatchObject({ name: "AbortError" });
    expect(terminate).toHaveBeenCalledOnce();
  });
});

it("keeps wrapped references in prose and groups adjacent pages until a heading", () => {
  const parts = splitTextbook("Look at\nsection 4 and then add.\fNow\npart a is 12 N.\fChapter 2. Fall\nNext.");
  expect(parts.map(s => s.title)).toEqual(["Page 1–2", "Page 3 · Chapter 2. Fall"]);
  expect(() => splitTextbook(" \f ")).toThrow("OCR");
});

import { readPdfPages } from "./textbook-pdf";

export type TeachingSection = { title: string; text: string; omittedPages?: number[] };

const MAX_TEXT = 4_000_000;
const MAX_SECTIONS = 2_000;
const MAX_EXCERPT = 6_000;

// A UTF-16 limit can land between the two halves of a supplementary character.
function prefix(text: string, size: number) {
  return text.slice(0, size).replace(/[\uD800-\uDBFF]$/, "");
}

function excerptEnd(text: string) {
  if (text.length <= MAX_EXCERPT) return text.length;
  const window = prefix(text, MAX_EXCERPT);
  const half = Math.floor(MAX_EXCERPT / 2);
  for (const separator of ["\n\n", "\n", ". ", " "]) {
    const index = window.lastIndexOf(separator);
    if (index >= half) return index + separator.length;
  }
  return window.length;
}

function append(sections: TeachingSection[], title: string, text: string) {
  const label = title.replace(/[\p{Cc}\p{Cf}\s]+/gu, " ").trim() || "Reading";
  for (let part = 1; text.length; part++) {
    const end = excerptEnd(text);
    const excerpt = text.slice(0, end);
    text = text.slice(end);
    if (!excerpt.trim()) continue;
    if (sections.length >= MAX_SECTIONS) {
      throw new Error("This book has more than 2,000 sections. Choose a smaller part.");
    }
    const suffix = part === 1 ? "" : ` · Part ${part}`;
    sections.push({ title: prefix(label, 100 - suffix.length).trimEnd() + suffix, text: excerpt });
  }
}

// Only visit plausible heading and code-fence lines, even in a book with millions of newlines.
const boundaries = /^ {0,3}(?:`{3,}|~{3,}|#{1,6}[ \t]+|(?:chapter|unit|lesson|part|section|appendix|page)[ \t]+(?:\d+|[ivxlcdm]+|[a-z])\b|(?:={2,}|-{2,})[ \t]*$).*$/gim;

function sectionsForPages(pages: string[], paged: boolean) {
  const sections: TeachingSection[] = [];
  let fence = "";
  for (const [index, page] of pages.entries()) {
    const pageTitle = paged ? `Page ${index + 1}` : "";
    let title = pageTitle || "Reading";
    let start = 0;
    // Keep headings in the excerpt, including long titles and consecutive headings.
    for (const match of page.matchAll(boundaries)) {
      const line = match[0].trim();
      const marker = line.match(/^`{3,}|^~{3,}/)?.[0];
      if (marker) {
        if (!fence) fence = marker;
        else if (line === marker && marker.startsWith(fence)) fence = "";
        continue;
      }
      if (fence) continue;
      if (/^[a-z]/i.test(line) && (line.length > 100 || /\.{3,}/.test(line) ||
        !/^[A-Z]\w+\s+([A-Z]|[IVXLCDM]+|\d+)(?:$|[.:–—-]|\s+[A-Z])/.test(line))) continue;
      let position = match.index;
      let heading = line.replace(/^#{1,6}[ \t]+/, "");
      if (/^(?:={2,}|-{2,})$/.test(line)) {
        // Underlined Markdown headings begin on the previous nonempty line.
        position = page.lastIndexOf("\n", match.index - 2) + 1;
        heading = page.slice(position, match.index).trim();
        if (!heading || position < start || /^#{1,6}[ \t]/.test(heading)) continue;
      }
      append(sections, title, page.slice(start, position));
      start = position;
      title = pageTitle ? `${pageTitle} · ${heading}` : heading;
    }
    append(sections, title, page.slice(start));
  }
  if (!sections.length) throw new Error("There’s no text to read. Choose selectable text or run text recognition (OCR) first.");
  if (!paged) return sections;
  const omitted = pages.flatMap((page, i) => page.trim() ? [] : [i + 1]);
  const joined: TeachingSection[] = [];
  let lastPage = 0;
  for (const section of sections) {
    const number = Number(/^Page (\d+)/.exec(section.title)?.[1]);
    const prior = joined.at(-1);
    if (prior && number === lastPage + 1 && section.title === "Page " + number &&
        prior.text.length + section.text.length + 1 <= MAX_EXCERPT) {
      prior.title = prefix(prior.title.replace(/^Page (\d+)(?:–\d+)?/, "Page $1–" + number), 100);
      prior.text += "\n" + section.text;
    } else joined.push(section);
    lastPage = number;
  }
  if (omitted.length) joined[0].omittedPages = omitted;
  return joined;
}

export function splitTextbook(text: string): TeachingSection[] {
  if (text.length > MAX_TEXT) throw new Error("Choose a portion with at most 4,000,000 characters.");
  if (text.includes("\0")) throw new Error("Choose a UTF-8 text file or a PDF with selectable text.");
  const pages = text.replace(/\r\n?/g, "\n").split("\f", MAX_SECTIONS + 1);
  if (pages.length > MAX_SECTIONS) throw new Error("Choose a portion with at most 2,000 pages.");
  return sectionsForPages(pages, pages.length > 1);
}

async function localBytes(file: File, signal: AbortSignal) {
  const bytes = new Uint8Array(file.size);
  const reader = file.stream().getReader();
  const cancel = () => { void reader.cancel().catch(() => {}); };
  signal.addEventListener("abort", cancel, { once: true });
  try {
    let offset = 0;
    while (true) {
      const { done, value } = await reader.read();
      signal.throwIfAborted();
      if (done) break;
      bytes.set(value, offset);
      offset += value.length;
    }
    if (offset !== file.size) throw new Error("Incomplete file");
    return bytes;
  } catch {
    signal.throwIfAborted();
    throw new Error("Couldn’t read the full file. Choose a local copy and try again.");
  } finally {
    signal.removeEventListener("abort", cancel);
    reader.releaseLock();
  }
}

export async function readTextbook(file: File, signal: AbortSignal): Promise<TeachingSection[]> {
  signal.throwIfAborted();
  const pdf = /\.pdf$/i.test(file.name);
  if (!pdf && !/\.(txt|md|markdown)$/i.test(file.name)) {
    throw new Error("Choose a TXT, Markdown (.md or .markdown) or PDF file.");
  }
  const limit = pdf ? 64 : 8;
  if (file.size > limit * 1024 * 1024) throw new Error(`Choose a file of ${limit} MiB or less.`);
  if (!file.size) throw new Error("This file is empty. Choose a book with text.");
  const bytes = await localBytes(file, signal);
  signal.throwIfAborted();
  if (pdf) return sectionsForPages(await readPdfPages(bytes, signal, MAX_TEXT), true);

  let text: string;
  try {
    text = new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    throw new Error("Save the text as UTF-8 and try again.");
  }
  return splitTextbook(text);
}

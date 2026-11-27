import { CATEGORY_META, HighlightCategory, HighlightEntry, ReadingStatus } from "./types";

const FRONTMATTER_RE = /^---\r?\n[\s\S]*?\r?\n---(?:\r?\n|$)/;
const HIGHLIGHT_RE = /==([^=\n][\s\S]*?)==(?:\s*%%clip-note:(?:\[([a-z]+)\])?\s*([\s\S]*?)%%)?/g;
const SUMMARY_BLOCK_RE =
  /> \[!summary\] Highlights & Margin Notes\r?\n(?:>.*\r?\n?)*/;

export function splitFrontmatter(markdown: string): { frontmatter: string; body: string } {
  const match = markdown.match(FRONTMATTER_RE);
  if (!match) {
    return { frontmatter: "", body: markdown };
  }
  return {
    frontmatter: match[0],
    body: markdown.slice(match[0].length),
  };
}

export function normalizeStatus(raw: unknown): ReadingStatus {
  if (typeof raw === "string") {
    const val = raw.trim().toLowerCase();
    if (val === "reading" || val === "in-progress") return "reading";
    if (val === "archived" || val === "done" || val === "read") return "archived";
  }
  return "inbox";
}

export function clampProgress(raw: unknown): number {
  const num = typeof raw === "number" ? raw : Number(raw);
  if (!Number.isFinite(num)) return 0;
  return Math.max(0, Math.min(100, Math.round(num)));
}

export function estimateReadingMinutes(
  markdown: string,
  wpm = 220
): { wordCount: number; minutes: number } {
  const { body } = splitFrontmatter(markdown);
  const plain = body
    .replace(/%%[\s\S]*?%%/g, " ")
    .replace(/!\[[^\]]*\]\([^)]*\)/g, " ")
    .replace(/\[([^\]]+)\]\([^)]*\)/g, "$1")
    .replace(/[`#>*_~=|]/g, " ")
    .trim();
  if (!plain) return { wordCount: 0, minutes: 1 };
  const words = plain.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const safeWpm = Math.max(60, wpm || 220);
  const minutes = Math.max(1, Math.ceil(wordCount / safeWpm));
  return { wordCount, minutes };
}

function parseCategory(raw: string | undefined): HighlightCategory {
  if (raw === "insight" || raw === "action" || raw === "question") {
    return raw;
  }
  return "quote";
}

export function extractHighlights(markdown: string): HighlightEntry[] {
  const { frontmatter, body } = splitFrontmatter(markdown);
  const baseOffset = frontmatter.length;
  const entries: HighlightEntry[] = [];
  HIGHLIGHT_RE.lastIndex = 0;

  let match: RegExpExecArray | null;
  let idx = 0;
  while ((match = HIGHLIGHT_RE.exec(body)) !== null) {
    const text = match[1].trim();
    if (!text) continue;
    entries.push({
      index: idx++,
      text,
      category: parseCategory(match[2]),
      note: (match[3] ?? "").trim(),
      startOffset: baseOffset + match.index,
      endOffset: baseOffset + match.index + match[0].length,
    });
  }
  return entries;
}

function formatHighlightToken(
  text: string,
  category: HighlightCategory,
  note: string
): string {
  const cleanNote = note.replace(/%%/g, "").trim();
  const needsTag = category !== "quote" || cleanNote.length > 0;
  if (!needsTag) {
    return `==${text}==`;
  }
  return `==${text}== %%clip-note:[${category}] ${cleanNote}%%`;
}

export function applyHighlightToText(
  markdown: string,
  selectedText: string,
  category: HighlightCategory,
  marginNote = ""
): { updated: string; applied: boolean } {
  const target = selectedText.trim();
  if (!target) return { updated: markdown, applied: false };

  const { frontmatter, body } = splitFrontmatter(markdown);
  const idx = body.indexOf(target);
  if (idx === -1) {
    return { updated: markdown, applied: false };
  }

  // Avoid double-wrapping if already inside ==...==
  const before = body.slice(Math.max(0, idx - 2), idx);
  const after = body.slice(idx + target.length, idx + target.length + 2);
  if (before === "==" && after === "==") {
    return { updated: markdown, applied: false };
  }

  const replacement = formatHighlightToken(target, category, marginNote);
  const nextBody = body.slice(0, idx) + replacement + body.slice(idx + target.length);
  return { updated: frontmatter + nextBody, applied: true };
}

export function updateHighlightNote(
  markdown: string,
  highlightIndex: number,
  category: HighlightCategory,
  marginNote: string
): string {
  const entries = extractHighlights(markdown);
  const target = entries.find((e) => e.index === highlightIndex);
  if (!target) return markdown;

  const replacement = formatHighlightToken(target.text, category, marginNote);
  return (
    markdown.slice(0, target.startOffset) +
    replacement +
    markdown.slice(target.endOffset)
  );
}

export function removeHighlight(markdown: string, highlightIndex: number): string {
  const entries = extractHighlights(markdown);
  const target = entries.find((e) => e.index === highlightIndex);
  if (!target) return markdown;

  return (
    markdown.slice(0, target.startOffset) +
    target.text +
    markdown.slice(target.endOffset)
  );
}

export function buildSummaryCallout(highlights: HighlightEntry[]): string {
  if (highlights.length === 0) {
    return "";
  }
  const lines = ["> [!summary] Highlights & Margin Notes"];
  for (const h of highlights) {
    const meta = CATEGORY_META[h.category];
    const cleanText = h.text.replace(/\r?\n+/g, " ").trim();
    lines.push(`> - ${meta.emoji} **${meta.label}:** ${cleanText}`);
    if (h.note) {
      lines.push(`>   - *Note:* ${h.note.replace(/\r?\n+/g, " ").trim()}`);
    }
  }
  return lines.join("\n");
}

export function upsertSummaryCallout(markdown: string, summaryBlock: string): string {
  if (!summaryBlock) return markdown;
  const { frontmatter, body } = splitFrontmatter(markdown);
  const trimmedBody = body.replace(/^\r?\n+/, "");

  if (SUMMARY_BLOCK_RE.test(trimmedBody)) {
    const replaced = trimmedBody.replace(SUMMARY_BLOCK_RE, summaryBlock);
    return frontmatter + (frontmatter ? "\n" : "") + replaced;
  }

  return frontmatter + (frontmatter ? "\n" : "") + summaryBlock + "\n\n" + trimmedBody;
}

export function extractDomain(url: string): string {
  if (!url) return "";
  try {
    return new URL(url).hostname.replace(/^www\./, "");
  } catch {
    return "";
  }
}

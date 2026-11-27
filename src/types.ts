export type ReadingStatus = "inbox" | "reading" | "archived";

export type HighlightCategory = "quote" | "insight" | "action" | "question";

export interface HighlightEntry {
  index: number;
  text: string;
  category: HighlightCategory;
  note: string;
  startOffset: number;
  endOffset: number;
}

export interface ArticleSummary {
  filePath: string;
  title: string;
  sourceUrl: string;
  status: ReadingStatus;
  progress: number;
  wordCount: number;
  readingMinutes: number;
  highlightCount: number;
  modifiedAt: number;
}

export interface ClipReaderSettings {
  clippingsFolder: string;
  statusProperty: string;
  progressProperty: string;
  wordsPerMinute: number;
  readerWidthPx: number;
  readerFontSizePx: number;
  readerFontFamily: "serif" | "sans" | "mono";
  includeAllFrontmatterStatus: boolean;
}

export const DEFAULT_SETTINGS: ClipReaderSettings = {
  clippingsFolder: "Clippings",
  statusProperty: "status",
  progressProperty: "reading_progress",
  wordsPerMinute: 220,
  readerWidthPx: 680,
  readerFontSizePx: 17,
  readerFontFamily: "serif",
  includeAllFrontmatterStatus: true,
};

export const CATEGORY_META: Record<
  HighlightCategory,
  { label: string; emoji: string; cssClass: string }
> = {
  quote: { label: "Quote", emoji: "🟡", cssClass: "cr-cat-quote" },
  insight: { label: "Insight", emoji: "🔵", cssClass: "cr-cat-insight" },
  action: { label: "Action", emoji: "🟢", cssClass: "cr-cat-action" },
  question: { label: "Question", emoji: "🔴", cssClass: "cr-cat-question" },
};

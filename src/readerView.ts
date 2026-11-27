import {
  ItemView,
  MarkdownRenderer,
  Notice,
  TFile,
  WorkspaceLeaf,
  normalizePath,
} from "obsidian";
import ClipReaderPlugin from "./main";
import {
  applyHighlightToText,
  buildSummaryCallout,
  clampProgress,
  estimateReadingMinutes,
  extractDomain,
  extractHighlights,
  normalizeStatus,
  removeHighlight,
  splitFrontmatter,
  updateHighlightNote,
  upsertSummaryCallout,
} from "./markdownUtils";
import {
  ArticleSummary,
  CATEGORY_META,
  HighlightCategory,
  HighlightEntry,
  ReadingStatus,
} from "./types";

export const VIEW_TYPE_CLIP_READER = "clip-reader-view";

type QueueFilter = ReadingStatus | "all";

export class ClipReaderView extends ItemView {
  plugin: ClipReaderPlugin;
  private activeFile: TFile | null = null;
  private activeFilter: QueueFilter = "inbox";
  private searchQuery = "";
  private scrollTimer: number | null = null;
  private pendingSelection = "";

  constructor(leaf: WorkspaceLeaf, plugin: ClipReaderPlugin) {
    super(leaf);
    this.plugin = plugin;
  }

  getViewType(): string {
    return VIEW_TYPE_CLIP_READER;
  }

  getDisplayText(): string {
    return this.activeFile ? `ClipReader: ${this.activeFile.basename}` : "ClipReader";
  }

  getIcon(): string {
    return "book-open";
  }

  async onOpen(): Promise<void> {
    void this.render();
  }

  async onClose(): Promise<void> {
    if (this.scrollTimer !== null) {
      window.clearTimeout(this.scrollTimer);
      this.scrollTimer = null;
    }
  }

  async openFileInReader(file: TFile): Promise<void> {
    this.activeFile = file;
    await this.render();
  }

  showQueue(): void {
    this.activeFile = null;
    void this.render();
  }

  private async collectArticles(): Promise<ArticleSummary[]> {
    const {
      clippingsFolder,
      statusProperty,
      progressProperty,
      wordsPerMinute,
      includeAllFrontmatterStatus,
    } = this.plugin.settings;

    const folderPrefix = clippingsFolder ? normalizePath(clippingsFolder) + "/" : "";
    const files = this.app.vault.getMarkdownFiles();
    const results: ArticleSummary[] = [];

    for (const file of files) {
      const cache = this.app.metadataCache.getFileCache(file);
      const fm = cache?.frontmatter;
      const inFolder = folderPrefix ? file.path.startsWith(folderPrefix) : true;
      const hasStatusProp = fm && Object.prototype.hasOwnProperty.call(fm, statusProperty);

      if (!inFolder && !(includeAllFrontmatterStatus && hasStatusProp)) {
        continue;
      }

      const content = await this.app.vault.cachedRead(file);
      const { wordCount, minutes } = estimateReadingMinutes(content, wordsPerMinute);
      const highlights = extractHighlights(content);
      const status = normalizeStatus(fm?.[statusProperty]);
      const progress = clampProgress(fm?.[progressProperty]);
      const sourceUrl =
        (typeof fm?.url === "string" && fm.url) ||
        (typeof fm?.source === "string" && fm.source) ||
        "";

      results.push({
        filePath: file.path,
        title: (typeof fm?.title === "string" && fm.title) || file.basename,
        sourceUrl,
        status,
        progress,
        wordCount,
        readingMinutes: minutes,
        highlightCount: highlights.length,
        modifiedAt: file.stat.mtime,
      });
    }

    return results.sort((a, b) => b.modifiedAt - a.modifiedAt);
  }

  async render(): Promise<void> {
    if (this.scrollTimer !== null) {
      window.clearTimeout(this.scrollTimer);
      this.scrollTimer = null;
    }
    const container = this.contentEl;
    container.empty();
    container.addClass("cr-root");

    if (this.activeFile) {
      await this.renderReader(container, this.activeFile);
    } else {
      await this.renderQueue(container);
    }
  }

  private async renderQueue(container: HTMLElement): Promise<void> {
    const articles = await this.collectArticles();

    const header = container.createDiv({ cls: "cr-header" });
    header.createEl("h2", { text: "ClipReader Queue", cls: "cr-title" });
    const countLabel = header.createSpan({
      text: `${articles.length} articles`,
      cls: "cr-muted",
    });
    void countLabel;

    const controls = container.createDiv({ cls: "cr-controls" });
    const tabs = controls.createDiv({ cls: "cr-tabs" });
    const statuses: { key: QueueFilter; label: string }[] = [
      { key: "inbox", label: "Inbox" },
      { key: "reading", label: "Reading" },
      { key: "archived", label: "Archived" },
      { key: "all", label: "All" },
    ];

    for (const st of statuses) {
      const count =
        st.key === "all"
          ? articles.length
          : articles.filter((a) => a.status === st.key).length;
      const btn = tabs.createEl("button", {
        text: `${st.label} (${count})`,
        cls: `cr-tab ${this.activeFilter === st.key ? "is-active" : ""}`,
      });
      btn.addEventListener("click", () => {
        this.activeFilter = st.key;
        void this.render();
      });
    }

    const searchInput = controls.createEl("input", {
      type: "search",
      placeholder: "Filter by title or domain...",
      cls: "cr-search",
      value: this.searchQuery,
    });
    searchInput.addEventListener("input", () => {
      this.searchQuery = searchInput.value.toLowerCase();
      this.renderArticleList(listEl, articles);
    });

    const listEl = container.createDiv({ cls: "cr-queue-list" });
    this.renderArticleList(listEl, articles);
  }

  private renderArticleList(listEl: HTMLElement, articles: ArticleSummary[]): void {
    listEl.empty();
    const filtered = articles.filter((a) => {
      if (this.activeFilter !== "all" && a.status !== this.activeFilter) {
        return false;
      }
      if (this.searchQuery) {
        const hay = `${a.title} ${a.sourceUrl}`.toLowerCase();
        if (!hay.includes(this.searchQuery)) return false;
      }
      return true;
    });

    if (filtered.length === 0) {
      const empty = listEl.createDiv({ cls: "cr-empty" });
      empty.setText(
        `No articles in "${this.activeFilter}". Save articles to "${this.plugin.settings.clippingsFolder || "your vault"}" with Web Clipper or set frontmatter "${this.plugin.settings.statusProperty}: inbox".`
      );
      return;
    }

    for (const item of filtered) {
      const card = listEl.createDiv({ cls: "cr-card" });
      const top = card.createDiv({ cls: "cr-card-top" });
      const titleEl = top.createDiv({ text: item.title, cls: "cr-card-title" });
      titleEl.addEventListener("click", () => {
        const file = this.app.vault.getAbstractFileByPath(item.filePath);
        if (file instanceof TFile) {
          void this.openFileInReader(file);
        }
      });

      const metaRow = card.createDiv({ cls: "cr-card-meta" });
      const domain = extractDomain(item.sourceUrl);
      if (domain) {
        metaRow.createSpan({ text: domain, cls: "cr-badge" });
      }
      metaRow.createSpan({ text: `${item.readingMinutes} min read`, cls: "cr-muted" });
      metaRow.createSpan({
        text: `${item.highlightCount} highlights`,
        cls: "cr-muted",
      });
      metaRow.createSpan({ text: `${item.progress}%`, cls: "cr-muted" });

      const progressBar = card.createDiv({ cls: "cr-progress-track" });
      const fill = progressBar.createDiv({ cls: "cr-progress-fill" });
      fill.style.width = `${item.progress}%`;

      const actions = card.createDiv({ cls: "cr-card-actions" });
      const openBtn = actions.createEl("button", { text: "Read", cls: "mod-cta" });
      openBtn.addEventListener("click", () => {
        const file = this.app.vault.getAbstractFileByPath(item.filePath);
        if (file instanceof TFile) {
          void this.openFileInReader(file);
        }
      });

      const nextStatus: ReadingStatus =
        item.status === "inbox"
          ? "reading"
          : item.status === "reading"
            ? "archived"
            : "inbox";
      const statusLabel =
        item.status === "inbox"
          ? "Start Reading"
          : item.status === "reading"
            ? "Archive"
            : "Move to Inbox";
      const moveBtn = actions.createEl("button", { text: statusLabel });
      moveBtn.addEventListener("click", () => {
        void (async () => {
          const file = this.app.vault.getAbstractFileByPath(item.filePath);
          if (file instanceof TFile) {
            await this.setFileStatus(file, nextStatus);
            void this.render();
          }
        })();
      });
    }
  }

  private async renderReader(container: HTMLElement, file: TFile): Promise<void> {
    const rawContent = await this.app.vault.read(file);
    const cache = this.app.metadataCache.getFileCache(file);
    const fm = cache?.frontmatter;
    const status = normalizeStatus(fm?.[this.plugin.settings.statusProperty]);
    const savedProgress = clampProgress(fm?.[this.plugin.settings.progressProperty]);
    const sourceUrl =
      (typeof fm?.url === "string" && fm.url) ||
      (typeof fm?.source === "string" && fm.source) ||
      "";
    const { minutes, wordCount } = estimateReadingMinutes(
      rawContent,
      this.plugin.settings.wordsPerMinute
    );
    const highlights = extractHighlights(rawContent);

    const toolbar = container.createDiv({ cls: "cr-reader-toolbar" });
    const backBtn = toolbar.createEl("button", { text: "← Queue" });
    backBtn.addEventListener("click", () => this.showQueue());

    toolbar.createSpan({
      text: `${minutes} min · ${wordCount} words · ${savedProgress}%`,
      cls: "cr-muted",
    });

    const rightControls = toolbar.createDiv({ cls: "cr-toolbar-actions" });

    const statusSelect = rightControls.createEl("select", { cls: "dropdown" });
    for (const s of ["inbox", "reading", "archived"] as ReadingStatus[]) {
      const opt = statusSelect.createEl("option", { value: s, text: s });
      if (s === status) opt.selected = true;
    }
    statusSelect.addEventListener("change", () => {
      void (async () => {
        await this.setFileStatus(file, statusSelect.value as ReadingStatus);
        new Notice(`Status updated to ${statusSelect.value}`);
      })();
    });

    const summaryBtn = rightControls.createEl("button", {
      text: "Compile Summary",
      cls: "mod-cta",
    });
    summaryBtn.addEventListener("click", () => {
      void this.compileSummaryToFile(file);
    });

    if (sourceUrl) {
      const srcBtn = rightControls.createEl("button", { text: "Source ↗" });
      srcBtn.addEventListener("click", () => {
        window.open(sourceUrl, "_blank");
      });
    }

    const editBtn = rightControls.createEl("button", { text: "Edit MD" });
    editBtn.addEventListener("click", () => {
      void this.app.workspace.getLeaf(false).openFile(file);
    });

    const layout = container.createDiv({ cls: "cr-reader-layout" });

    // Main article column
    const scrollWrap = layout.createDiv({ cls: "cr-article-scroll" });
    const articleCol = scrollWrap.createDiv({
      cls: `cr-article-body cr-font-${this.plugin.settings.readerFontFamily}`,
    });
    articleCol.style.maxWidth = `${this.plugin.settings.readerWidthPx}px`;
    articleCol.style.fontSize = `${this.plugin.settings.readerFontSizePx}px`;

    articleCol.createEl("h1", {
      text: (typeof fm?.title === "string" && fm.title) || file.basename,
      cls: "cr-article-heading",
    });

    const { body } = splitFrontmatter(rawContent);
    const bodyEl = articleCol.createDiv({ cls: "cr-markdown-body" });
    await MarkdownRenderer.render(this.app, body, bodyEl, file.path, this);

    // Selection popover for highlighting
    const popover = container.createDiv({ cls: "cr-selection-popover is-hidden" });
    const noteInput = popover.createEl("input", {
      type: "text",
      placeholder: "Optional margin note...",
      cls: "cr-popover-input",
    });
    const catRow = popover.createDiv({ cls: "cr-popover-cats" });
    for (const cat of ["quote", "insight", "action", "question"] as HighlightCategory[]) {
      const meta = CATEGORY_META[cat];
      const btn = catRow.createEl("button", {
        text: `${meta.emoji} ${meta.label}`,
        cls: `cr-cat-btn ${meta.cssClass}`,
      });
      btn.addEventListener("click", () => {
        void (async () => {
          if (!this.pendingSelection) return;
          const current = await this.app.vault.read(file);
          const { updated, applied } = applyHighlightToText(
            current,
            this.pendingSelection,
            cat,
            noteInput.value
          );
          if (!applied) {
            new Notice("Could not match exact text in Markdown source.");
            popover.addClass("is-hidden");
            return;
          }
          await this.app.vault.modify(file, updated);
          this.pendingSelection = "";
          noteInput.value = "";
          popover.addClass("is-hidden");
          new Notice(`Highlighted as ${meta.label}`);
          await this.render();
        })();
      });
    }

    bodyEl.addEventListener("mouseup", () => {
      const sel = window.getSelection();
      const text = sel?.toString().trim() ?? "";
      if (text.length < 3) {
        popover.addClass("is-hidden");
        return;
      }
      this.pendingSelection = text;
      const range = sel?.getRangeAt(0);
      if (range) {
        const rect = range.getBoundingClientRect();
        popover.style.top = `${Math.max(56, rect.top - 78)}px`;
        popover.style.left = `${Math.max(16, Math.min(window.innerWidth - 360, rect.left))}px`;
      }
      popover.removeClass("is-hidden");
    });

    // Restore scroll position & track progress
    if (savedProgress > 0 && savedProgress < 98) {
      window.requestAnimationFrame(() => {
        const maxScroll = scrollWrap.scrollHeight - scrollWrap.clientHeight;
        if (maxScroll > 0) {
          scrollWrap.scrollTop = Math.round((savedProgress / 100) * maxScroll);
        }
      });
    }

    scrollWrap.addEventListener("scroll", () => {
      if (this.scrollTimer !== null) {
        window.clearTimeout(this.scrollTimer);
      }
      this.scrollTimer = window.setTimeout(() => {
        void (async () => {
          const maxScroll = scrollWrap.scrollHeight - scrollWrap.clientHeight;
          if (maxScroll <= 0) return;
          const pct = Math.min(
            100,
            Math.max(0, Math.round((scrollWrap.scrollTop / maxScroll) * 100))
          );
          await this.app.fileManager.processFrontMatter(
            file,
            (frontmatter: Record<string, unknown>) => {
              frontmatter[this.plugin.settings.progressProperty] = pct;
            }
          );
        })();
      }, 450);
    });

    // Margin Notes & Highlights Sidebar
    const sidebar = layout.createDiv({ cls: "cr-margin-sidebar" });
    sidebar.createEl("h3", {
      text: `Highlights & Notes (${highlights.length})`,
      cls: "cr-sidebar-title",
    });

    if (highlights.length === 0) {
      sidebar.createDiv({
        text: "Select any text in the article to highlight it and add a margin note.",
        cls: "cr-muted",
      });
    } else {
      for (const h of highlights) {
        this.renderHighlightCard(sidebar, file, h);
      }
    }
  }

  private renderHighlightCard(
    sidebar: HTMLElement,
    file: TFile,
    h: HighlightEntry
  ): void {
    const meta = CATEGORY_META[h.category];
    const card = sidebar.createDiv({ cls: `cr-highlight-card ${meta.cssClass}` });
    const head = card.createDiv({ cls: "cr-highlight-head" });
    head.createSpan({ text: `${meta.emoji} ${meta.label}`, cls: "cr-highlight-badge" });

    const delBtn = head.createEl("button", { text: "×", cls: "cr-icon-btn" });
    delBtn.title = "Remove highlight";
    delBtn.addEventListener("click", () => {
      void (async () => {
        const current = await this.app.vault.read(file);
        const next = removeHighlight(current, h.index);
        await this.app.vault.modify(file, next);
        await this.render();
      })();
    });

    card.createDiv({ text: h.text, cls: "cr-highlight-quote" });

    const noteArea = card.createEl("textarea", {
      placeholder: "Add margin note...",
      cls: "cr-margin-note-input",
    });
    noteArea.value = h.note;
    noteArea.addEventListener("change", () => {
      void (async () => {
        const current = await this.app.vault.read(file);
        const next = updateHighlightNote(current, h.index, h.category, noteArea.value);
        await this.app.vault.modify(file, next);
        new Notice("Margin note saved");
      })();
    });
  }

  async setFileStatus(file: TFile, status: ReadingStatus): Promise<void> {
    await this.app.fileManager.processFrontMatter(
      file,
      (fm: Record<string, unknown>) => {
        fm[this.plugin.settings.statusProperty] = status;
      }
    );
  }

  async compileSummaryToFile(file: TFile): Promise<void> {
    const raw = await this.app.vault.read(file);
    const highlights = extractHighlights(raw);
    if (highlights.length === 0) {
      new Notice("No highlights found in this article.");
      return;
    }
    const callout = buildSummaryCallout(highlights);
    const updated = upsertSummaryCallout(raw, callout);
    await this.app.vault.modify(file, updated);
    new Notice(`Compiled ${highlights.length} highlights into summary callout.`);
    await this.render();
  }
}

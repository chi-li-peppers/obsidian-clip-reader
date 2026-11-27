import { Notice, Plugin, TFile, WorkspaceLeaf } from "obsidian";
import { buildSummaryCallout, extractHighlights, upsertSummaryCallout } from "./markdownUtils";
import { ClipReaderView, VIEW_TYPE_CLIP_READER } from "./readerView";
import { ClipReaderSettingTab } from "./settings";
import { ClipReaderSettings, DEFAULT_SETTINGS, ReadingStatus } from "./types";

export default class ClipReaderPlugin extends Plugin {
  settings: ClipReaderSettings = DEFAULT_SETTINGS;

  async onload(): Promise<void> {
    await this.loadSettings();

    this.registerView(VIEW_TYPE_CLIP_READER, (leaf) => new ClipReaderView(leaf, this));

    this.addRibbonIcon("book-open", "Open ClipReader Queue", () => {
      void this.activateView();
    });

    this.addCommand({
      id: "open-reading-queue",
      name: "Open reading queue",
      callback: () => void this.activateView(),
    });

    this.addCommand({
      id: "open-current-note-in-reader",
      name: "Open current note in reader",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file) return false;
        if (!checking) {
          void this.openFileInReader(file);
        }
        return true;
      },
    });

    this.addCommand({
      id: "compile-highlights-summary",
      name: "Compile highlights & margin notes summary",
      checkCallback: (checking) => {
        const file = this.app.workspace.getActiveFile();
        if (!file) return false;
        if (!checking) {
          void this.compileSummaryForFile(file);
        }
        return true;
      },
    });

    for (const status of ["inbox", "reading", "archived"] as ReadingStatus[]) {
      this.addCommand({
        id: `set-reading-status-${status}`,
        name: `Mark current note as ${status}`,
        checkCallback: (checking) => {
          const file = this.app.workspace.getActiveFile();
          if (!file) return false;
          if (!checking) {
            void this.app.fileManager
              .processFrontMatter(file, (fm: Record<string, unknown>) => {
                fm[this.settings.statusProperty] = status;
              })
              .then(() => new Notice(`Reading status set to "${status}"`));
          }
          return true;
        },
      });
    }

    this.addSettingTab(new ClipReaderSettingTab(this.app, this));
  }

  async activateView(): Promise<ClipReaderView> {
    const { workspace } = this.app;
    let leaf: WorkspaceLeaf | null =
      workspace.getLeavesOfType(VIEW_TYPE_CLIP_READER)[0] ?? null;

    if (!leaf) {
      leaf = workspace.getLeaf("tab");
      await leaf.setViewState({ type: VIEW_TYPE_CLIP_READER, active: true });
    }
    void workspace.revealLeaf(leaf);
    return leaf.view as ClipReaderView;
  }

  async openFileInReader(file: TFile): Promise<void> {
    const view = await this.activateView();
    await view.openFileInReader(file);
  }

  async compileSummaryForFile(file: TFile): Promise<void> {
    const raw = await this.app.vault.read(file);
    const highlights = extractHighlights(raw);
    if (highlights.length === 0) {
      new Notice("No highlights found in current note.");
      return;
    }
    const updated = upsertSummaryCallout(raw, buildSummaryCallout(highlights));
    await this.app.vault.modify(file, updated);
    new Notice(`Compiled ${highlights.length} highlights into summary.`);
  }

  async loadSettings(): Promise<void> {
    const data = (await this.loadData()) as Partial<ClipReaderSettings> | null;
    this.settings = Object.assign({}, DEFAULT_SETTINGS, data);
  }

  async saveSettings(): Promise<void> {
    await this.saveData(this.settings);
  }
}

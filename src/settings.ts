import { App, PluginSettingTab, Setting, SettingDefinitionItem } from "obsidian";
import ClipReaderPlugin from "./main";

export class ClipReaderSettingTab extends PluginSettingTab {
  plugin: ClipReaderPlugin;

  constructor(app: App, plugin: ClipReaderPlugin) {
    super(app, plugin);
    this.plugin = plugin;
  }

  getSettingDefinitions(): SettingDefinitionItem[] {
    return [
      {
        type: "group",
        name: "Reading queue",
        items: [
          {
            name: "Clippings folder",
            desc: "Folder where Web Clipper saves articles (e.g. Clippings).",
            control: {
              type: "text",
              key: "clippingsFolder",
              placeholder: "Clippings",
              defaultValue: "Clippings",
            },
          },
          {
            name: "Include notes with status property",
            desc: "Also show any vault note that has the reading status property (inbox / reading / archived) outside the clippings folder.",
            control: {
              type: "toggle",
              key: "includeAllFrontmatterStatus",
              defaultValue: true,
            },
          },
          {
            name: "Status property name",
            desc: "Frontmatter property used for queue status (inbox, reading, archived).",
            control: {
              type: "text",
              key: "statusProperty",
              placeholder: "status",
              defaultValue: "status",
            },
          },
          {
            name: "Progress property name",
            desc: "Frontmatter property used to store reading progress (0-100).",
            control: {
              type: "text",
              key: "progressProperty",
              placeholder: "reading_progress",
              defaultValue: "reading_progress",
            },
          },
        ],
      },
      {
        type: "group",
        name: "Typography & layout",
        items: [
          {
            name: "Reading speed (WPM)",
            desc: "Words per minute used to estimate reading time.",
            control: {
              type: "slider",
              key: "wordsPerMinute",
              min: 120,
              max: 400,
              step: 10,
              defaultValue: 220,
            },
          },
          {
            name: "Reader column width (px)",
            desc: "Maximum width of the article text in Reader Mode.",
            control: {
              type: "slider",
              key: "readerWidthPx",
              min: 520,
              max: 920,
              step: 20,
              defaultValue: 680,
            },
          },
          {
            name: "Reader font size (px)",
            desc: "Font size for article body in Reader Mode.",
            control: {
              type: "slider",
              key: "readerFontSizePx",
              min: 14,
              max: 24,
              step: 1,
              defaultValue: 17,
            },
          },
          {
            name: "Reader font family",
            desc: "Typography style in Reader Mode.",
            control: {
              type: "dropdown",
              key: "readerFontFamily",
              defaultValue: "serif",
              options: {
                serif: "Serif (Book)",
                sans: "Sans-serif (Clean)",
                mono: "Monospace",
              },
            },
          },
        ],
      },
    ];
  }

  display(): void {
    const { containerEl } = this;
    containerEl.empty();

    new Setting(containerEl).setName("Reading queue").setHeading();

    new Setting(containerEl)
      .setName("Clippings folder")
      .setDesc("Folder where Web Clipper saves articles (e.g. Clippings).")
      .addText((text) =>
        text
          .setPlaceholder("Clippings")
          .setValue(this.plugin.settings.clippingsFolder)
          .onChange(async (value) => {
            this.plugin.settings.clippingsFolder = value.trim();
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Include notes with status property")
      .setDesc(
        "Also show any vault note that has the reading status property (inbox / reading / archived) outside the clippings folder."
      )
      .addToggle((toggle) =>
        toggle
          .setValue(this.plugin.settings.includeAllFrontmatterStatus)
          .onChange(async (value) => {
            this.plugin.settings.includeAllFrontmatterStatus = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Status property name")
      .setDesc("Frontmatter property used for queue status (inbox, reading, archived).")
      .addText((text) =>
        text
          .setPlaceholder("status")
          .setValue(this.plugin.settings.statusProperty)
          .onChange(async (value) => {
            this.plugin.settings.statusProperty = value.trim() || "status";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Progress property name")
      .setDesc("Frontmatter property used to store reading progress (0-100).")
      .addText((text) =>
        text
          .setPlaceholder("reading_progress")
          .setValue(this.plugin.settings.progressProperty)
          .onChange(async (value) => {
            this.plugin.settings.progressProperty =
              value.trim() || "reading_progress";
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl).setName("Typography & layout").setHeading();

    new Setting(containerEl)
      .setName("Reading speed (WPM)")
      .setDesc("Words per minute used to estimate reading time.")
      .addSlider((slider) =>
        slider
          .setLimits(120, 400, 10)
          .setValue(this.plugin.settings.wordsPerMinute)
          .onChange(async (value) => {
            this.plugin.settings.wordsPerMinute = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Reader column width (px)")
      .setDesc("Maximum width of the article text in Reader Mode.")
      .addSlider((slider) =>
        slider
          .setLimits(520, 920, 20)
          .setValue(this.plugin.settings.readerWidthPx)
          .onChange(async (value) => {
            this.plugin.settings.readerWidthPx = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Reader font size (px)")
      .setDesc("Font size for article body in Reader Mode.")
      .addSlider((slider) =>
        slider
          .setLimits(14, 24, 1)
          .setValue(this.plugin.settings.readerFontSizePx)
          .onChange(async (value) => {
            this.plugin.settings.readerFontSizePx = value;
            await this.plugin.saveSettings();
          })
      );

    new Setting(containerEl)
      .setName("Reader font family")
      .setDesc("Typography style in Reader Mode.")
      .addDropdown((drop) =>
        drop
          .addOption("serif", "Serif (Book)")
          .addOption("sans", "Sans-serif (Clean)")
          .addOption("mono", "Monospace")
          .setValue(this.plugin.settings.readerFontFamily)
          .onChange(async (value) => {
            if (value === "serif" || value === "sans" || value === "mono") {
              this.plugin.settings.readerFontFamily = value;
              await this.plugin.saveSettings();
            }
          })
      );
  }
}

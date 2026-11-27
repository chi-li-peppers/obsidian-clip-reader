# ClipReader

A Read-it-Later reader and margin-note workspace for **Obsidian Web Clipper** articles.

![ClipReader Reader Mode](docs/clipreader-reader.png)

![ClipReader Reading Queue](docs/clipreader-queue.png)

## Features

- **Reading Queue (`Inbox` / `Reading` / `Archived`)**: Automatically collects clipped notes from your `Clippings/` folder or any note with a `status` property.
- **Distraction-Free Reader Mode**: Customizable column width, font family (`Serif`, `Sans`, `Mono`), and font size.
- **Scroll Progress Tracking**: Remembers your reading progress (`reading_progress` in frontmatter) and restores your position when you return.
- **Color Highlights & Margin Notes**: Select text in Reader Mode to highlight as **Quote**, **Insight**, **Action**, or **Question** and attach margin notes stored in clean, portable Markdown (`==text== %%clip-note:[category] note%%`).
- **One-Click Summary Callout**: Compiles all highlights and margin notes into a `> [!summary]` callout at the top of the note.

## Installation

### From Obsidian Community Plugins
1. Open **Settings → Community plugins** in Obsidian.
2. Disable Restricted Mode if prompted, then click **Browse**.
3. Search for **ClipReader**, click **Install**, and then **Enable**.

### Manual Installation
1. Download `main.js`, `manifest.json`, and `styles.css` from the latest GitHub release.
2. Copy them into `<your-vault>/.obsidian/plugins/clip-reader/`.
3. Reload community plugins in Obsidian settings and enable **ClipReader**.

## Usage

1. Save articles to your `Clippings/` folder using **Obsidian Web Clipper** (or add `status: inbox` to any note's frontmatter).
2. Click the book icon in the left ribbon (or run **Open reading queue** from the Command Palette) to view your queue.
3. Click **Read** on any article to open distraction-free Reader Mode. Your scroll position is saved automatically.
4. Select any sentence in the article to highlight it as a **Quote**, **Insight**, **Action**, or **Question** and optionally attach a margin note.
5. Click **Compile Summary** in the reader toolbar to insert or update a `> [!summary]` callout with all your highlights and margin notes at the top of the Markdown file.

## Commands

- `Open reading queue`
- `Open current note in reader`
- `Compile highlights & margin notes summary`
- `Mark current note as inbox / reading / archived`

## Support

If you find ClipReader useful, you can support development on [Patreon](https://www.patreon.com/c/chi_li_peppers).

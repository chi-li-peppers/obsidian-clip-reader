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

## Commands

- `ClipReader: Open reading queue`
- `ClipReader: Open current note in ClipReader`
- `ClipReader: Compile highlights & margin notes summary`
- `ClipReader: Mark current note as inbox / reading / archived`

## Support

If you find ClipReader useful, you can support development on [Patreon](https://www.patreon.com/c/chi_li_peppers).

# Markdown Ink for OpenChamber

A notebook-style preview for `.md` and `.markdown` files opened in OpenChamber **Files**. It adds no files to the notebook being read and needs no separate website or service.

## Screenshots

![Light preview showing yellow highlights, a blue ink circle around a number, a pinned note, and a framed table](docs/screenshots/light.png)

![The same Markdown note in dark mode](docs/screenshots/dark.png)

## Install

In OpenChamber 2.8.1 or later, open **Settings → Extensions** and install the ZIP from [GitHub Releases](https://github.com/TCXM/openchamber-markdown-ink/releases/latest), or use `https://github.com/TCXM/openchamber-markdown-ink` as the install URL. Markdown Ink contributes only a file preview and requests no project-files capability.

## Build from source

```sh
npm ci
npm run build
npm test
```

For local development, install the built folder from **Settings → Extensions**.

## Use

Open any Markdown file in **Files**. The host sends only that file's text to the extension. Use **Source** to edit the original file. If multiple extensions claim Markdown, OpenChamber uses its first enabled, approved match. Disable Markdown Ink to return to the native Markdown preview.

Select text and click **Cite** near the end of the selection. The file path and quoted text are appended to the chat draft, where you can type your question before sending.

Links to headings in the current note scroll to the heading. On OpenChamber 2.8.1, links to other local Markdown files show the target and let you copy its path for use in **Files**. To follow those links directly, disable Markdown Ink in **Settings → Extensions** and reopen the note in the built-in preview.

## Notebook library build

Build an installable folder with the library included:

```sh
npm ci
npm run build -- --library /path/to/new/install-folder
```

This builds outside the live extension folder. It uses the same extension and file-editor IDs. Update in place rather than uninstalling if you want to retain the extension's stored data.

Open **Markdown Ink** from the context panel rail (or the workspace tabs on the phone). Open the **Library settings** icon, enable the notebook library, and choose a folder in the current project. Expand folders in the document tree or follow Markdown links and heading links inside the selected folder. The document tree can be collapsed on smaller screens. Turn the library off in the same menu; the Files preview is still available. OpenChamber 2.8.1 does not expose host settings fields for standalone extensions.

The library calls only the SDK's directory listing and text reading methods. OpenChamber 2.8.1 requires approval for the entire extension on an update that adds `files`, and that capability includes project-wide read and write access. The library starts off and makes no file requests until enabled. OpenChamber does not offer a separate toggle for the Files editor; pausing the extension returns Files to the native preview and also pauses the library.

The preview supports standard Markdown, tables, code blocks, in-page anchors, and external HTTP links. HTML is displayed as text; images show their alt text, and relative file links are displayed as text because the file-editor SDK does not expose a way to open neighboring files. The page background follows OpenChamber. Text and links use neutral colors for light or dark mode, emphasis stays yellow, and ordinary Markdown blockquotes (`>`) render as muted sticky notes.

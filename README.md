# OpenBoard

**Plan. Organize. Execute.**  
A small, native project manager for one person — now rebuilt for **Windows 10+** (Tauri + React/TypeScript + Rust core) and web.

## Features

- **Kanban or List.** Backlog as the first column, your own lanes after it. Drag a card between lanes; `Ctrl+]` and `Ctrl+[` move it a lane, `Ctrl+Enter` marks it done.
- **Work items** with IDs like `WEB-12`, four types, five priorities, colored labels, due dates, modules, and notes.
- **Task panel** beside the board with **Details** and **History** (every change to a work item, what it was and what it became, with the time).
- **Projects as spaces.** The sidebar shows one project at a time: Overview, Work items, Modules, Labels, Pins, and Archive.
- **Home** (`Ctrl+0`): what's overdue, due this week, and in progress across every project.
- **Command Palette** (`Ctrl+K`) searches every project (titles, IDs, notes, labels, modules).
- **Collapsible & resizable sidebar** (`Ctrl+S`).
- **Archive** work items: off the board and out of search, history kept, back in a click.
- **Your data**: one local SQLite file (`%APPDATA%\OpenBoard\OpenBoard.sqlite`), export/import as JSON.
- **Settings**: light, dark, or system appearance; comfortable or compact card density.
- **Agents**: the `openboard` CLI and MCP server (`core/`) let AI agents list, add, edit, move, and archive work items.

## Build for Windows 10+

Requirements: [Rust](https://rustup.rs/), [Node.js](https://nodejs.org/), and Visual Studio C++ Build Tools.

```powershell
cd desktop
npm install
npm run tauri build
```

The `.exe` and `.msi` installers are output to `desktop\src-tauri\target\release\bundle\`.

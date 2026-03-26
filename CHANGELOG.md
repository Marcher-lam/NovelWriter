# NovelWriter Changelog

## [0.2.0] - 2026-03-26

### Added
- **Architectural Migration**: Fully migrated the desktop backend from Electron to **Tauri (Rust)**, delivering enhanced performance, native dialogs, and a drastically reduced application footprint.
- **Advanced Editing**: Integrated TipTap for full WYSIWYG rich text editing alongside CodeMirror 6 for real-time Markdown source parsing. Smoothly toggle between both modes (Ctrl/Cmd + M).
- **Export Capabilities**: Added robust, fully-styled DOCX generation alongside the existing TXT export.
- **AI Integration**: Added an embedded AI writing assistant panel with local model bridging capabilities to bypass web cross-origin restrictions.
- **Enhanced UX**: Implemented a comprehensive drag-and-drop mechanism for reordering chapters hierarchically, and polished the terminal/split panel layout.

---

## [0.1.0] - 2026-03-21

### Added
- Initial project setup with Vite + React 18 + TypeScript
- Electron desktop application framework
- Multi-novel project management
- Hierarchical chapter tree (Volume → Chapter → Section)
- Dual-mode editor (Source preview with basic Markdown rendering)
- Light/Dark/System theme switching
- Full-text search across chapters
- Export to TXT format
- Auto-save with debouncing
- Real-time word count

### Known Limitations
- TipTap rich text mode not yet integrated (placeholder only)
- CodeMirror syntax highlighting not yet integrated
- Drag-and-drop reordering not implemented
- DOCX export returns TXT content (docx library not installed)
- File watcher for external changes not implemented
- No application icon yet

---

## Planned Features

### Phase 2: Enhanced Editor (Completed)
- ✅ Integrate TipTap for rich text WYSIWYG editing
- ✅ Integrate CodeMirror 6 for source code editing with Markdown highlighting
- ✅ Sync content between both editor modes
- ✅ Add formatting toolbar with active state indicators

### Phase 3: Advanced Features (Completed)
- ✅ Drag-and-drop chapter reordering (dnd-kit)
- ✅ Complete DOCX export with proper styling
- [ ] File system watcher for external changes
- [ ] Search history and advanced search options
- [ ] Word count goals and statistics panel

### Phase 4: Polish & Distribution
- [ ] Application icon for all platforms
- ✅ Cross-platform builders using Tauri
- [ ] Auto-update mechanism
- [ ] Comprehensive testing
- ✅ User documentation

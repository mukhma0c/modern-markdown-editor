# Modern Markdown Editor

A feature-rich, responsive WYSIWYG Markdown editor built with vanilla HTML, CSS, and JavaScript. Supports both online and offline usage with syntax highlighting, live preview, and extensive formatting capabilities.

![Markdown Editor](https://img.shields.io/badge/Markdown-Editor-blue)
![License](https://img.shields.io/badge/License-MIT-green)
![Vanilla JS](https://img.shields.io/badge/Vanilla-JavaScript-yellow)
![Responsive](https://img.shields.io/badge/Design-Responsive-purple)

## ✨ Features

### Core Features
- **Live Preview** - Real-time markdown rendering with split-screen view
- **Syntax Highlighting** - Code blocks with support for 8+ programming languages
- **Responsive Design** - Works seamlessly on desktop and mobile devices
- **Theme Support** - Multiple themes including dark, light, sepia, and high-contrast
- **Auto-save** - Automatic local storage of your work

### Formatting Toolbar
- **Text Formatting**: Bold, Italic, Strikethrough
- **Headers**: H1 through H6 support
- **Lists**: Ordered and unordered lists with proper nesting
- **Links & Images**: Easy insertion with drag-and-drop support
- **Code Blocks**: Inline code and fenced code blocks
- **Tables**: Full table creation and editing
- **Blockquotes**: Quote formatting

### Advanced Features
- **Keyboard Shortcuts** - Full shortcut support (Ctrl+B, Ctrl+I, etc.)
- **Export Options** - HTML and PDF export capabilities
- **Drag & Drop** - Image upload and insertion
- **Resizable Panels** - Adjustable split-screen layout
- **Copy Code** - One-click code copying from blocks
- **Nested Lists** - Proper indentation and nesting support

### Offline Version
- **Zero Dependencies** - Works completely offline
- **Embedded Assets** - Local FontAwesome icons and Prism.js
- **93% Smaller** - Optimized bundle size (~50KB vs 700KB+)
- **Isolated Systems** - Perfect for air-gapped environments

## 🚀 Quick Start

### Online Version (CDN)
1. Open `index.html` in your browser
2. Start editing markdown in the left panel
3. See live preview in the right panel

### Offline Version (Self-Contained)
1. Open `markdown-editor-offline/index.html` in your browser
2. Works without internet connection
3. All dependencies embedded locally

## 📁 Project Structure

```
markdown-editor/
├── index.html                          # Main online version
├── css/
│   ├── main.css                        # Core styles and layout
│   ├── themes.css                      # Theme definitions
│   └── syntax-highlighting.css         # Code syntax styling
├── js/
│   ├── app.js                          # Main application entry
│   ├── markdown-parser.js              # Markdown to HTML parser
│   ├── editor-controller.js            # Editor functionality
│   ├── preview-controller.js           # Preview rendering
│   ├── toolbar-controller.js           # Toolbar interactions
│   ├── file-manager.js                 # Export/import handling
│   └── image-handler.js                # Image upload/drag-drop
├── markdown-editor-offline/             # Self-contained offline version
│   ├── index.html                      # Offline main file
│   ├── css/                            # Same CSS files + vendor
│   │   └── vendor/                     # Embedded dependencies
│   └── js/                             # Same JS files + vendor
│       └── vendor/                     # Embedded Prism.js
├── LICENSE                             # MIT License
└── README.md                           # This file
```

## 🎨 Themes

The editor supports multiple themes that can be switched dynamically:

- **Light Theme** - Clean, bright interface (default)
- **Dark Theme** - Easy on the eyes for extended use
- **Sepia Theme** - Comfortable reading with warm tones
- **High Contrast** - Accessibility-focused with enhanced contrast

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
|----------|--------|
| `Ctrl+B` | Bold text |
| `Ctrl+I` | Italic text |
| `Ctrl+K` | Insert link |
| `Ctrl+Shift+C` | Insert code block |
| `Ctrl+Shift+T` | Insert table |
| `Ctrl+Shift+Q` | Insert blockquote |
| `Ctrl+1-6` | Insert heading (H1-H6) |
| `Ctrl+U` | Unordered list |
| `Ctrl+O` | Ordered list |

## 🔧 Supported Markdown Features

- [x] Headers (H1-H6)
- [x] Bold, Italic, Strikethrough
- [x] Inline and fenced code blocks
- [x] Syntax highlighting (JavaScript, Python, HTML, CSS, JSON, Bash, SQL, Markdown)
- [x] Tables with proper borders and formatting
- [x] Ordered and unordered lists (with nesting)
- [x] Links (with automatic target="_blank" for external)
- [x] Images (with drag-and-drop support)
- [x] Blockquotes
- [x] Horizontal rules
- [x] Autolinks
- [x] Line breaks

## 💾 Export Options

- **HTML Export** - Clean HTML with embedded styles
- **PDF Export** - Browser-based PDF generation
- **Raw Markdown** - Download as .md file

## 🌐 Browser Support

- ✅ Chrome 70+
- ✅ Firefox 65+
- ✅ Safari 12+
- ✅ Edge 79+

## 🛠️ Development

The project uses vanilla JavaScript with no build process required:

1. Clone the repository
2. Open `index.html` in your browser
3. Start developing!

### File Modifications
- Modify CSS in the `css/` directory
- Add JavaScript functionality in the `js/` directory
- Both online and offline versions need to be updated separately

## 📊 Bundle Size Comparison

| Version | Size | Dependencies |
|---------|------|-------------|
| Online | ~700KB+ | CDN (FontAwesome, Prism.js) |
| Offline | ~50KB | Embedded minimal subsets |
| **Savings** | **93%** | **Zero external requests** |

## 🤝 Contributing

1. Fork the repository
2. Create a feature branch (`git checkout -b feature/amazing-feature`)
3. Commit your changes (`git commit -m 'Add amazing feature'`)
4. Push to the branch (`git push origin feature/amazing-feature`)
5. Open a Pull Request

## 📄 License

This project is licensed under the MIT License - see the [LICENSE](LICENSE) file for details.

## 🙏 Acknowledgments

- [Prism.js](https://prismjs.com/) for syntax highlighting
- [Font Awesome](https://fontawesome.com/) for icons
- Inspired by modern markdown editors like Typora and Mark Text

## 🐛 Bug Reports

If you find any issues, please report them in the [Issues](../../issues) section.

## ⭐ Show Your Support

Give a ⭐️ if this project helped you!

---

**Built with ❤️ using vanilla JavaScript**

**Vibecoded with Claude sonnet 4 using roocode**
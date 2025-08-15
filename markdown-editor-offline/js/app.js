/**
 * Main Application - Initializes and coordinates all components
 */
class MarkdownEditorApp {
  constructor() {
    this.components = {};
    this.currentTheme = this.getStoredTheme();
    this.isFullscreen = false;
    
    this.init();
  }

  /**
   * Initialize the application
   */
  async init() {
    try {
      // Wait for DOM to be ready
      if (document.readyState === 'loading') {
        await new Promise(resolve => {
          document.addEventListener('DOMContentLoaded', resolve);
        });
      }

      // Initialize theme first
      this.initializeTheme();
      
      // Initialize core components
      this.initializeComponents();
      
      // Set up global event listeners
      this.setupGlobalEventListeners();
      
      // Set up modals
      this.setupModals();
      
      // Set up resizer
      this.setupResizer();
      
      // Set up keyboard shortcuts
      this.setupKeyboardShortcuts();
      
      // Load initial content
      this.loadInitialContent();
      
      // Mark app as ready
      document.body.classList.add('app-ready');
      
      console.log('Markdown Editor initialized successfully');
      
    } catch (error) {
      console.error('Error initializing Markdown Editor:', error);
      this.showError('Failed to initialize editor');
    }
  }

  /**
   * Initialize all components
   */
  initializeComponents() {
    const editorElement = document.getElementById('markdown-editor');
    const previewElement = document.getElementById('markdown-preview');
    
    if (!editorElement || !previewElement) {
      throw new Error('Required DOM elements not found');
    }

    // Initialize parser
    this.components.parser = new MarkdownParser();
    
    // Initialize preview controller
    this.components.preview = new PreviewController(previewElement);
    
    // Initialize editor controller
    this.components.editor = new EditorController(editorElement, previewElement);
    
    // Initialize file manager
    this.components.fileManager = new FileManager(this.components.editor, this.components.parser);
    
    // Initialize toolbar controller
    this.components.toolbar = new ToolbarController(editorElement);
    
    // Initialize image handler
    this.components.imageHandler = new ImageHandler(this.components.editor, this.components.fileManager);
    
    // Connect components
    this.connectComponents();
  }

  /**
   * Connect components together
   */
  connectComponents() {
    // Connect editor to preview
    this.components.editor.editor.addEventListener('input', () => {
      const content = this.components.editor.getContent();
      this.components.preview.render(content);
    });

    // Connect toolbar to editor
    this.components.toolbar.editor = this.components.editor.editor;
    
    // Set up cross-component communication
    this.setupComponentCommunication();
  }

  /**
   * Set up communication between components
   */
  setupComponentCommunication() {
    // Listen for editor events
    this.components.editor.editor.addEventListener('previewUpdated', (e) => {
      this.updateDocumentStats(e.detail);
    });

    // Listen for file manager events
    document.addEventListener('fileOpened', (e) => {
      this.handleFileOpened(e.detail);
    });

    // Listen for theme changes
    document.addEventListener('themeChanged', (e) => {
      this.handleThemeChanged(e.detail);
    });
  }

  /**
   * Set up global event listeners
   */
  setupGlobalEventListeners() {
    // Theme toggle
    const themeToggle = document.querySelector('.theme-toggle');
    if (themeToggle) {
      themeToggle.addEventListener('click', () => {
        this.toggleTheme();
      });
    }

    // Fullscreen toggle
    const fullscreenToggle = document.querySelector('.fullscreen-toggle');
    if (fullscreenToggle) {
      fullscreenToggle.addEventListener('click', () => {
        this.toggleFullscreen();
      });
    }

    // Window resize
    window.addEventListener('resize', () => {
      this.handleWindowResize();
    });

    // Handle visibility change
    document.addEventListener('visibilitychange', () => {
      this.handleVisibilityChange();
    });
  }

  /**
   * Set up modal functionality
   */
  setupModals() {
    this.setupLinkModal();
    this.setupTableModal();
    // Image modal is handled by ImageHandler
  }

  /**
   * Set up link modal
   */
  setupLinkModal() {
    const modal = document.getElementById('link-modal');
    const insertBtn = document.getElementById('link-insert');
    const cancelBtn = document.getElementById('link-cancel');
    const closeBtn = modal.querySelector('.modal-close');
    const linkText = document.getElementById('link-text');
    const linkUrl = document.getElementById('link-url');

    // Insert link
    insertBtn.addEventListener('click', () => {
      const text = linkText.value.trim();
      const url = linkUrl.value.trim();
      
      if (!url) {
        this.showError('Please enter a URL');
        return;
      }
      
      const linkMarkdown = `[${text || 'Link'}](${url})`;
      this.components.editor.insertText(linkMarkdown);
      
      this.closeLinkModal();
      this.components.fileManager.showNotification('Link inserted', 'success');
    });

    // Cancel
    cancelBtn.addEventListener('click', () => {
      this.closeLinkModal();
    });

    // Close
    closeBtn.addEventListener('click', () => {
      this.closeLinkModal();
    });

    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        this.closeLinkModal();
      }
    });

    // Handle Enter key
    linkUrl.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        insertBtn.click();
      }
    });
  }

  /**
   * Set up table modal
   */
  setupTableModal() {
    const modal = document.getElementById('table-modal');
    const insertBtn = document.getElementById('table-insert');
    const cancelBtn = document.getElementById('table-cancel');
    const closeBtn = modal.querySelector('.modal-close');

    // Insert table
    insertBtn.addEventListener('click', () => {
      const rows = parseInt(document.getElementById('table-rows').value) || 3;
      const cols = parseInt(document.getElementById('table-cols').value) || 3;
      const hasHeader = document.getElementById('table-header').checked;
      
      const tableMarkdown = this.generateTableMarkdown(rows, cols, hasHeader);
      this.components.editor.insertText(tableMarkdown);
      
      this.closeTableModal();
      this.components.fileManager.showNotification('Table inserted', 'success');
    });

    // Cancel
    cancelBtn.addEventListener('click', () => {
      this.closeTableModal();
    });

    // Close
    closeBtn.addEventListener('click', () => {
      this.closeTableModal();
    });

    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        this.closeTableModal();
      }
    });
  }

  /**
   * Set up resizer for split-screen
   */
  setupResizer() {
    const resizer = document.getElementById('resizer');
    const editorPanel = document.querySelector('.editor-panel');
    const previewPanel = document.querySelector('.preview-panel');
    const container = document.querySelector('.editor-container');

    if (!resizer || !editorPanel || !previewPanel || !container) return;

    let isResizing = false;
    let startX = 0;
    let startEditorWidth = 0;

    // Mouse down
    resizer.addEventListener('mousedown', (e) => {
      isResizing = true;
      startX = e.clientX;
      startEditorWidth = editorPanel.offsetWidth;
      
      document.body.style.cursor = 'col-resize';
      document.body.style.userSelect = 'none';
      
      // Add resizing class for visual feedback
      container.classList.add('resizing');
    });

    // Mouse move
    document.addEventListener('mousemove', (e) => {
      if (!isResizing) return;
      
      const deltaX = e.clientX - startX;
      const containerWidth = container.offsetWidth;
      const newEditorWidth = startEditorWidth + deltaX;
      const minWidth = 300; // Minimum panel width
      const maxWidth = containerWidth - minWidth;
      
      if (newEditorWidth >= minWidth && newEditorWidth <= maxWidth) {
        const editorPercent = (newEditorWidth / containerWidth) * 100;
        const previewPercent = 100 - editorPercent;
        
        editorPanel.style.flex = `0 0 ${editorPercent}%`;
        previewPanel.style.flex = `0 0 ${previewPercent}%`;
        
        // Store preference
        localStorage.setItem('editor-split-ratio', editorPercent.toString());
      }
    });

    // Mouse up
    document.addEventListener('mouseup', () => {
      if (isResizing) {
        isResizing = false;
        document.body.style.cursor = '';
        document.body.style.userSelect = '';
        container.classList.remove('resizing');
      }
    });

    // Load saved split ratio
    this.loadSplitRatio();
  }

  /**
   * Set up keyboard shortcuts
   */
  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      // Let toolbar controller handle its shortcuts first
      if (this.components.toolbar && this.components.toolbar.handleKeyboardShortcut(e)) {
        return;
      }
      
      // Handle other global shortcuts
      const ctrlKey = e.ctrlKey || e.metaKey;
      
      if (ctrlKey) {
        switch (e.key) {
          case '/':
            e.preventDefault();
            this.togglePreview();
            break;
          case '.':
            e.preventDefault();
            this.toggleTheme();
            break;
          case 'F11':
          case 'f':
            if (e.shiftKey) {
              e.preventDefault();
              this.toggleFullscreen();
            }
            break;
        }
      }
      
      // Escape key for closing modals
      if (e.key === 'Escape') {
        this.closeAllModals();
      }
    });
  }

  /**
   * Load initial content
   */
  loadInitialContent() {
    // Set default content if editor is empty
    const currentContent = this.components.editor.getContent();
    
    if (!currentContent.trim()) {
      const defaultContent = `# Welcome to Markdown Editor

This is a **modern** WYSIWYG markdown editor with *real-time* preview.

## Features
- Live preview
- Syntax highlighting  
- Export options
- Drag & drop images
- And much more!

### Code Example
\`\`\`javascript
// Code blocks with syntax highlighting
console.log('Hello, World!');
\`\`\`

### Lists
1. Ordered lists
2. Work great
3. For organizing content

- Unordered lists
- Are also supported
- With multiple levels

### Tables
| Feature | Status |
|---------|--------|
| Preview | ✓ |
| Export | ✓ |
| Themes | ✓ |

> **Tip:** Try the toolbar buttons above or use keyboard shortcuts like Ctrl+B for bold!

---

Start editing this content or create a new document. Your changes are automatically saved locally.
`;
      
      this.components.editor.setContent(defaultContent);
    }
  }

  /**
   * Initialize theme system
   */
  initializeTheme() {
    // Apply stored theme
    this.applyTheme(this.currentTheme);
    
    // Update theme toggle icon
    this.updateThemeToggleIcon();
  }

  /**
   * Toggle between light and dark themes
   */
  toggleTheme() {
    const themes = ['light', 'dark'];
    const currentIndex = themes.indexOf(this.currentTheme);
    const nextIndex = (currentIndex + 1) % themes.length;
    
    this.currentTheme = themes[nextIndex];
    this.applyTheme(this.currentTheme);
    this.storeTheme(this.currentTheme);
    this.updateThemeToggleIcon();
  }

  /**
   * Apply theme to document
   * @param {string} theme - Theme name
   */
  applyTheme(theme) {
    // Prevent transitions during theme change
    document.body.classList.add('theme-transitioning');
    
    // Apply theme
    document.documentElement.setAttribute('data-theme', theme);
    
    // Remove transition prevention after a short delay
    setTimeout(() => {
      document.body.classList.remove('theme-transitioning');
    }, 50);
  }

  /**
   * Update theme toggle icon
   */
  updateThemeToggleIcon() {
    const themeToggle = document.querySelector('.theme-toggle i');
    if (themeToggle) {
      themeToggle.className = this.currentTheme === 'dark' ? 'fas fa-sun' : 'fas fa-moon';
    }
  }

  /**
   * Get stored theme preference
   * @returns {string} - Theme name
   */
  getStoredTheme() {
    const stored = localStorage.getItem('markdown-editor-theme');
    if (stored) return stored;
    
    // Default to system preference
    if (window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches) {
      return 'dark';
    }
    
    return 'light';
  }

  /**
   * Store theme preference
   * @param {string} theme - Theme name
   */
  storeTheme(theme) {
    localStorage.setItem('markdown-editor-theme', theme);
  }

  /**
   * Toggle fullscreen mode
   */
  toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen().catch(err => {
        console.warn('Error attempting to enable fullscreen:', err);
      });
    } else {
      document.exitFullscreen().catch(err => {
        console.warn('Error attempting to exit fullscreen:', err);
      });
    }
  }

  /**
   * Generate table markdown
   * @param {number} rows - Number of rows
   * @param {number} cols - Number of columns
   * @param {boolean} hasHeader - Whether to include header
   * @returns {string} - Table markdown
   */
  generateTableMarkdown(rows, cols, hasHeader) {
    let table = '\n';
    
    // Header row
    if (hasHeader) {
      table += '|';
      for (let i = 0; i < cols; i++) {
        table += ` Header ${i + 1} |`;
      }
      table += '\n';
      
      // Separator row
      table += '|';
      for (let i = 0; i < cols; i++) {
        table += '---------|';
      }
      table += '\n';
      
      rows--; // Reduce rows since we added header
    }
    
    // Data rows
    for (let i = 0; i < rows; i++) {
      table += '|';
      for (let j = 0; j < cols; j++) {
        table += ` Cell ${i + 1}-${j + 1} |`;
      }
      table += '\n';
    }
    
    table += '\n';
    return table;
  }

  /**
   * Close link modal
   */
  closeLinkModal() {
    const modal = document.getElementById('link-modal');
    modal.classList.remove('active');
    
    // Reset form
    document.getElementById('link-text').value = '';
    document.getElementById('link-url').value = '';
  }

  /**
   * Close table modal
   */
  closeTableModal() {
    const modal = document.getElementById('table-modal');
    modal.classList.remove('active');
    
    // Reset form
    document.getElementById('table-rows').value = '3';
    document.getElementById('table-cols').value = '3';
    document.getElementById('table-header').checked = true;
  }

  /**
   * Close all modals
   */
  closeAllModals() {
    const modals = document.querySelectorAll('.modal.active');
    modals.forEach(modal => {
      modal.classList.remove('active');
    });
    
    // Reset forms
    this.closeLinkModal();
    this.closeTableModal();
    if (this.components.imageHandler) {
      this.components.imageHandler.closeImageModal();
    }
  }

  /**
   * Load saved split ratio
   */
  loadSplitRatio() {
    const savedRatio = localStorage.getItem('editor-split-ratio');
    if (savedRatio) {
      const editorPercent = parseFloat(savedRatio);
      const previewPercent = 100 - editorPercent;
      
      const editorPanel = document.querySelector('.editor-panel');
      const previewPanel = document.querySelector('.preview-panel');
      
      if (editorPanel && previewPanel) {
        editorPanel.style.flex = `0 0 ${editorPercent}%`;
        previewPanel.style.flex = `0 0 ${previewPercent}%`;
      }
    }
  }

  /**
   * Handle window resize
   */
  handleWindowResize() {
    // Trigger scroll sync update
    if (this.components.editor) {
      setTimeout(() => {
        this.components.editor.syncScroll();
      }, 100);
    }
  }

  /**
   * Handle visibility change
   */
  handleVisibilityChange() {
    if (!document.hidden && this.components.editor) {
      // Focus editor when page becomes visible
      this.components.editor.focus();
    }
  }

  /**
   * Handle file opened event
   * @param {Object} detail - Event detail
   */
  handleFileOpened(detail) {
    console.log('File opened:', detail);
  }

  /**
   * Handle theme changed event
   * @param {Object} detail - Event detail
   */
  handleThemeChanged(detail) {
    console.log('Theme changed:', detail);
  }

  /**
   * Update document stats
   * @param {Object} stats - Document statistics
   */
  updateDocumentStats(stats) {
    // Could update a status bar with additional stats
    console.log('Document stats updated:', stats);
  }

  /**
   * Show error message
   * @param {string} message - Error message
   */
  showError(message) {
    if (this.components.fileManager) {
      this.components.fileManager.showNotification(message, 'error');
    } else {
      console.error('Error:', message);
      alert(message); // Fallback
    }
  }

  /**
   * Toggle preview panel visibility (for mobile)
   */
  togglePreview() {
    const container = document.querySelector('.editor-container');
    const previewPanel = document.querySelector('.preview-panel');
    
    if (container && previewPanel) {
      container.classList.toggle('preview-hidden');
    }
  }

  /**
   * Get application state
   * @returns {Object} - Application state
   */
  getState() {
    return {
      theme: this.currentTheme,
      content: this.components.editor ? this.components.editor.getContent() : '',
      splitRatio: localStorage.getItem('editor-split-ratio'),
      components: Object.keys(this.components)
    };
  }
}

// Initialize the application when the script loads
const app = new MarkdownEditorApp();

// Make app globally available for debugging
window.markdownEditor = app;

// Add some CSS animations that weren't in the main CSS
const additionalStyles = `
  .app-ready {
    animation: fadeIn 0.5s ease-in-out;
  }
  
  .resizing {
    user-select: none;
  }
  
  .resizing .editor-panel,
  .resizing .preview-panel {
    pointer-events: none;
  }
  
  .theme-transitioning,
  .theme-transitioning * {
    transition: none !important;
  }
  
  @media (max-width: 768px) {
    .preview-hidden .preview-panel {
      display: none;
    }
    
    .preview-hidden .resizer {
      display: none;
    }
  }
  
  .notification {
    animation: slideInRight 0.3s ease-out;
  }
  
  @keyframes slideInRight {
    from {
      transform: translateX(100%);
      opacity: 0;
    }
    to {
      transform: translateX(0);
      opacity: 1;
    }
  }
  
  @keyframes slideOut {
    to {
      transform: translateX(100%);
      opacity: 0;
    }
  }
`;

// Inject additional styles
const styleSheet = document.createElement('style');
styleSheet.textContent = additionalStyles;
document.head.appendChild(styleSheet);
/**
 * File Manager - Handles file operations, import/export functionality
 */
class FileManager {
  constructor(editor, parser) {
    this.editor = editor;
    this.parser = parser;
    this.currentFile = null;
    this.setupEventListeners();
  }

  /**
   * Set up event listeners for file operations
   */
  setupEventListeners() {
    // File input for importing
    this.setupFileInput();
    
    // Drag and drop for file import
    this.setupDragAndDrop();
    
    // Keyboard shortcuts
    this.setupKeyboardShortcuts();
  }

  /**
   * Set up file input for importing files
   */
  setupFileInput() {
    // Create hidden file input
    const fileInput = document.createElement('input');
    fileInput.type = 'file';
    fileInput.accept = '.md,.txt,.markdown';
    fileInput.style.display = 'none';
    fileInput.id = 'file-import-input';
    document.body.appendChild(fileInput);

    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        this.importFile(file);
      }
      // Reset the input
      fileInput.value = '';
    });
  }

  /**
   * Set up drag and drop for file import
   */
  setupDragAndDrop() {
    const editorPanel = document.querySelector('.editor-panel');
    if (!editorPanel) return;

    // Prevent default drag behaviors
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      editorPanel.addEventListener(eventName, this.preventDefaults, false);
      document.body.addEventListener(eventName, this.preventDefaults, false);
    });

    // Highlight drop zone
    ['dragenter', 'dragover'].forEach(eventName => {
      editorPanel.addEventListener(eventName, () => {
        this.highlightDropZone(true);
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      editorPanel.addEventListener(eventName, () => {
        this.highlightDropZone(false);
      }, false);
    });

    // Handle dropped files
    editorPanel.addEventListener('drop', (e) => {
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        const file = files[0];
        if (this.isTextFile(file)) {
          this.importFile(file);
        } else {
          this.showNotification('Only text and markdown files are supported', 'error');
        }
      }
    }, false);
  }

  /**
   * Set up keyboard shortcuts for file operations
   */
  setupKeyboardShortcuts() {
    document.addEventListener('keydown', (e) => {
      const ctrlKey = e.ctrlKey || e.metaKey;
      
      if (ctrlKey) {
        switch (e.key.toLowerCase()) {
          case 'o':
            e.preventDefault();
            this.openFile();
            break;
          case 's':
            e.preventDefault();
            if (e.shiftKey) {
              this.saveAs();
            } else {
              this.save();
            }
            break;
          case 'n':
            e.preventDefault();
            this.newFile();
            break;
          case 'e':
            e.preventDefault();
            if (e.shiftKey) {
              this.exportMenu();
            }
            break;
        }
      }
    });
  }

  /**
   * Prevent default drag behaviors
   * @param {Event} e - Event object
   */
  preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  /**
   * Highlight or unhighlight the drop zone
   * @param {boolean} highlight - Whether to highlight
   */
  highlightDropZone(highlight) {
    const dropOverlay = document.getElementById('drop-overlay');
    if (dropOverlay) {
      dropOverlay.classList.toggle('active', highlight);
    }
  }

  /**
   * Check if a file is a text file
   * @param {File} file - The file to check
   * @returns {boolean} - True if it's a text file
   */
  isTextFile(file) {
    const textTypes = [
      'text/plain',
      'text/markdown',
      'application/x-markdown'
    ];
    
    const textExtensions = ['.md', '.txt', '.markdown', '.mdown', '.mkd'];
    
    return textTypes.includes(file.type) || 
           textExtensions.some(ext => file.name.toLowerCase().endsWith(ext));
  }

  /**
   * Import a file
   * @param {File} file - The file to import
   */
  async importFile(file) {
    try {
      const content = await this.readFileContent(file);
      
      // Check if there are unsaved changes
      if (this.hasUnsavedChanges()) {
        const shouldProceed = confirm(
          'You have unsaved changes. Opening a new file will discard them. Continue?'
        );
        if (!shouldProceed) return;
      }

      // Set the content
      this.editor.setContent(content);
      this.currentFile = {
        name: file.name,
        content: content,
        lastModified: file.lastModified
      };

      this.showNotification(`Opened "${file.name}"`, 'success');
      this.updateTitle();
      
    } catch (error) {
      console.error('Error importing file:', error);
      this.showNotification('Failed to import file', 'error');
    }
  }

  /**
   * Read file content
   * @param {File} file - The file to read
   * @returns {Promise<string>} - Promise resolving to file content
   */
  readFileContent(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = (e) => {
        resolve(e.target.result);
      };
      
      reader.onerror = (e) => {
        reject(new Error('Failed to read file'));
      };
      
      reader.readAsText(file);
    });
  }

  /**
   * Open file dialog
   */
  openFile() {
    const fileInput = document.getElementById('file-import-input');
    if (fileInput) {
      fileInput.click();
    }
  }

  /**
   * Create a new file
   */
  newFile() {
    if (this.hasUnsavedChanges()) {
      const shouldProceed = confirm(
        'You have unsaved changes. Creating a new file will discard them. Continue?'
      );
      if (!shouldProceed) return;
    }

    this.editor.clear();
    this.currentFile = null;
    this.updateTitle();
    this.showNotification('New file created', 'success');
  }

  /**
   * Save current file
   */
  save() {
    if (this.currentFile) {
      this.saveAs(this.currentFile.name);
    } else {
      this.saveAs();
    }
  }

  /**
   * Save file with a specific name
   * @param {string} filename - Optional filename
   */
  saveAs(filename) {
    const content = this.editor.getContent();
    const name = filename || this.generateFilename();
    
    this.downloadFile(content, name, 'text/markdown');
    
    // Update current file info
    this.currentFile = {
      name: name,
      content: content,
      lastModified: Date.now()
    };
    
    this.updateTitle();
    this.showNotification(`Saved as "${name}"`, 'success');
  }

  /**
   * Export content in various formats
   * @param {string} format - Export format (html, pdf, md)
   */
  export(format) {
    const content = this.editor.getContent();
    const basename = this.getBasename();
    
    switch (format) {
      case 'html':
        this.exportAsHtml(content, basename);
        break;
      case 'pdf':
        this.exportAsPdf(content, basename);
        break;
      case 'md':
      case 'markdown':
        this.exportAsMarkdown(content, basename);
        break;
      case 'docx':
        this.exportAsDocx(content, basename);
        break;
      default:
        this.showNotification(`Unknown export format: ${format}`, 'error');
    }
  }

  /**
   * Export as HTML
   * @param {string} content - Markdown content
   * @param {string} basename - Base filename
   */
  exportAsHtml(content, basename) {
    const html = this.parser.parse(content);
    const title = this.extractTitle(content) || 'Document';
    
    const fullHtml = this.generateHtmlDocument(html, title);
    this.downloadFile(fullHtml, `${basename}.html`, 'text/html');
    this.showNotification('Exported as HTML', 'success');
  }

  /**
   * Export as PDF (opens print dialog)
   * @param {string} content - Markdown content
   * @param {string} basename - Base filename
   */
  exportAsPdf(content, basename) {
    const html = this.parser.parse(content);
    const title = this.extractTitle(content) || 'Document';
    
    // Create a new window for printing
    const printWindow = window.open('', '_blank');
    const printDocument = this.generatePrintDocument(html, title);
    
    printWindow.document.write(printDocument);
    printWindow.document.close();
    
    // Focus and print
    printWindow.focus();
    setTimeout(() => {
      printWindow.print();
    }, 250);
    
    this.showNotification('Opening print dialog for PDF export', 'info');
  }

  /**
   * Export as Markdown
   * @param {string} content - Markdown content
   * @param {string} basename - Base filename
   */
  exportAsMarkdown(content, basename) {
    this.downloadFile(content, `${basename}.md`, 'text/markdown');
    this.showNotification('Exported as Markdown', 'success');
  }

  /**
   * Export as DOCX (simplified - just downloads as .docx with HTML content)
   * @param {string} content - Markdown content
   * @param {string} basename - Base filename
   */
  exportAsDocx(content, basename) {
    const html = this.parser.parse(content);
    const docxContent = this.generateDocxContent(html);
    
    this.downloadFile(docxContent, `${basename}.docx`, 'application/vnd.openxmlformats-officedocument.wordprocessingml.document');
    this.showNotification('Exported as DOCX (basic format)', 'success');
  }

  /**
   * Generate complete HTML document
   * @param {string} content - HTML content
   * @param {string} title - Document title
   * @returns {string} - Complete HTML document
   */
  generateHtmlDocument(content, title) {
    return `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>${this.escapeHtml(title)}</title>
    <style>
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, 'Helvetica Neue', Arial, sans-serif;
            line-height: 1.6;
            color: #333;
            max-width: 800px;
            margin: 0 auto;
            padding: 2rem;
            background-color: #fff;
        }
        
        h1, h2, h3, h4, h5, h6 {
            margin-top: 2rem;
            margin-bottom: 1rem;
            font-weight: 600;
            line-height: 1.25;
        }
        
        h1, h2 {
            border-bottom: 1px solid #eaecef;
            padding-bottom: 0.5rem;
        }
        
        p {
            margin-bottom: 1rem;
        }
        
        code {
            background-color: #f6f8fa;
            border-radius: 0.25rem;
            font-size: 85%;
            margin: 0;
            padding: 0.2em 0.4em;
        }
        
        pre {
            background-color: #f6f8fa;
            border-radius: 0.5rem;
            font-size: 85%;
            line-height: 1.45;
            overflow: auto;
            padding: 1rem;
            margin: 1rem 0;
        }
        
        pre code {
            background-color: transparent;
            border: 0;
            font-size: 100%;
            margin: 0;
            padding: 0;
        }
        
        blockquote {
            border-left: 0.25rem solid #dfe2e5;
            color: #6a737d;
            margin: 0 0 1rem 0;
            padding: 0 1rem;
        }
        
        table {
            border-collapse: collapse;
            margin: 1rem 0;
            width: 100%;
        }
        
        th, td {
            border: 1px solid #dfe2e5;
            padding: 0.5rem 1rem;
            text-align: left;
        }
        
        th {
            background-color: #f6f8fa;
            font-weight: 600;
        }
        
        img {
            max-width: 100%;
            height: auto;
        }
        
        hr {
            background-color: #e1e4e8;
            border: 0;
            height: 0.25rem;
            margin: 2rem 0;
        }
        
        ul, ol {
            margin: 0 0 1rem 0;
            padding-left: 2rem;
        }
        
        li {
            margin-bottom: 0.25rem;
        }
        
        a {
            color: #0366d6;
            text-decoration: none;
        }
        
        a:hover {
            text-decoration: underline;
        }
        
        @media print {
            body {
                margin: 0;
                padding: 1in;
            }
        }
    </style>
</head>
<body>
    ${content}
</body>
</html>`;
  }

  /**
   * Generate print document
   * @param {string} content - HTML content
   * @param {string} title - Document title
   * @returns {string} - Print-optimized HTML document
   */
  generatePrintDocument(content, title) {
    return this.generateHtmlDocument(content, title).replace(
      '<style>',
      `<style>
        @page {
            margin: 1in;
            size: letter;
        }
        
        body {
            font-size: 12pt;
            line-height: 1.4;
        }
        
        h1 { font-size: 18pt; }
        h2 { font-size: 16pt; }
        h3 { font-size: 14pt; }
        h4, h5, h6 { font-size: 12pt; }
        
        pre, code {
            font-size: 10pt;
            page-break-inside: avoid;
        }
        
        table {
            page-break-inside: avoid;
        }
        
        h1, h2, h3, h4, h5, h6 {
            page-break-after: avoid;
        }`
    );
  }

  /**
   * Generate basic DOCX content (simplified)
   * @param {string} html - HTML content
   * @returns {string} - Basic DOCX-compatible content
   */
  generateDocxContent(html) {
    // This is a very simplified version
    // For a full DOCX export, you'd want to use a library like docx or html-docx-js
    return `<html><head><meta charset="utf-8"></head><body>${html}</body></html>`;
  }

  /**
   * Download a file
   * @param {string} content - File content
   * @param {string} filename - File name
   * @param {string} mimeType - MIME type
   */
  downloadFile(content, filename, mimeType) {
    const blob = new Blob([content], { type: mimeType });
    const url = URL.createObjectURL(blob);
    
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    a.style.display = 'none';
    
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    
    // Clean up the URL object
    setTimeout(() => URL.revokeObjectURL(url), 100);
  }

  /**
   * Extract title from markdown content
   * @param {string} content - Markdown content
   * @returns {string|null} - Extracted title or null
   */
  extractTitle(content) {
    const lines = content.split('\n');
    for (const line of lines) {
      const match = line.match(/^#\s+(.+)$/);
      if (match) {
        return match[1].trim();
      }
    }
    return null;
  }

  /**
   * Get base filename without extension
   * @returns {string} - Base filename
   */
  getBasename() {
    if (this.currentFile) {
      return this.currentFile.name.replace(/\.[^/.]+$/, '');
    }
    
    // Generate filename from content
    const content = this.editor.getContent();
    const title = this.extractTitle(content);
    
    if (title) {
      return this.sanitizeFilename(title);
    }
    
    return 'document';
  }

  /**
   * Generate a filename
   * @returns {string} - Generated filename
   */
  generateFilename() {
    const content = this.editor.getContent();
    const title = this.extractTitle(content);
    
    if (title) {
      return this.sanitizeFilename(title) + '.md';
    }
    
    const date = new Date().toISOString().split('T')[0];
    return `document-${date}.md`;
  }

  /**
   * Sanitize filename
   * @param {string} filename - Raw filename
   * @returns {string} - Sanitized filename
   */
  sanitizeFilename(filename) {
    return filename
      .replace(/[^a-z0-9]/gi, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '')
      .toLowerCase();
  }

  /**
   * Check if there are unsaved changes
   * @returns {boolean} - True if there are unsaved changes
   */
  hasUnsavedChanges() {
    if (!this.currentFile) {
      return this.editor.getContent().trim() !== '';
    }
    
    return this.editor.getContent() !== this.currentFile.content;
  }

  /**
   * Update document title
   */
  updateTitle() {
    const baseTitle = 'Markdown Editor';
    let title = baseTitle;
    
    if (this.currentFile) {
      title = `${this.currentFile.name} - ${baseTitle}`;
      if (this.hasUnsavedChanges()) {
        title = `• ${title}`;
      }
    } else if (this.editor.getContent().trim()) {
      title = `Untitled - ${baseTitle}`;
      if (this.hasUnsavedChanges()) {
        title = `• ${title}`;
      }
    }
    
    document.title = title;
  }

  /**
   * Show export menu
   */
  exportMenu() {
    // This could open a modal with export options
    // For now, just show available formats
    const formats = ['HTML', 'PDF', 'Markdown'];
    const choice = prompt(`Export as:\n${formats.map((f, i) => `${i + 1}. ${f}`).join('\n')}\n\nEnter number:`);
    
    const index = parseInt(choice) - 1;
    if (index >= 0 && index < formats.length) {
      this.export(formats[index].toLowerCase());
    }
  }

  /**
   * Show notification
   * @param {string} message - Notification message
   * @param {string} type - Notification type (success, error, info)
   */
  showNotification(message, type = 'info') {
    // Create notification element
    const notification = document.createElement('div');
    notification.className = `notification notification-${type}`;
    notification.textContent = message;
    notification.style.cssText = `
      position: fixed;
      top: 1rem;
      right: 1rem;
      background: var(--bg-primary);
      border: 1px solid var(--border-color);
      border-radius: var(--border-radius);
      padding: 0.75rem 1rem;
      box-shadow: var(--shadow-lg);
      z-index: 2000;
      max-width: 300px;
      animation: slideIn 0.3s ease-out;
    `;
    
    // Add type-specific styling
    if (type === 'success') {
      notification.style.borderColor = 'var(--accent-success)';
      notification.style.color = 'var(--accent-success)';
    } else if (type === 'error') {
      notification.style.borderColor = 'var(--accent-danger)';
      notification.style.color = 'var(--accent-danger)';
    }
    
    document.body.appendChild(notification);
    
    // Auto-remove after 3 seconds
    setTimeout(() => {
      if (notification.parentNode) {
        notification.style.animation = 'slideOut 0.3s ease-out';
        setTimeout(() => {
          if (notification.parentNode) {
            notification.parentNode.removeChild(notification);
          }
        }, 300);
      }
    }, 3000);
  }

  /**
   * Escape HTML characters
   * @param {string} text - Text to escape
   * @returns {string} - Escaped text
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = FileManager;
}
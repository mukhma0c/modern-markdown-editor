/**
 * Toolbar Controller - Handles toolbar button actions and markdown formatting
 */
class ToolbarController {
  constructor(editor) {
    this.editor = editor;
    this.setupEventListeners();
    this.undoStack = [];
    this.redoStack = [];
    this.maxUndoSteps = 50;
  }

  /**
   * Set up event listeners for toolbar buttons
   */
  setupEventListeners() {
    const toolbar = document.querySelector('.toolbar');
    if (!toolbar) return;

    // Handle toolbar button clicks
    toolbar.addEventListener('click', (e) => {
      const button = e.target.closest('.toolbar-btn');
      if (!button) return;

      const action = button.dataset.action;
      if (action) {
        e.preventDefault();
        this.handleAction(action);
        button.blur(); // Remove focus after action
      }
    });

    // Add tooltip functionality
    this.setupTooltips();
  }

  /**
   * Handle toolbar actions
   * @param {string} action - The action to perform
   */
  handleAction(action) {
    this.saveToUndoStack();

    switch (action) {
      case 'bold':
        this.wrapSelection('**', '**');
        break;
      case 'italic':
        this.wrapSelection('*', '*');
        break;
      case 'strikethrough':
        this.wrapSelection('~~', '~~');
        break;
      case 'heading1':
        this.insertAtLineStart('# ');
        break;
      case 'heading2':
        this.insertAtLineStart('## ');
        break;
      case 'heading3':
        this.insertAtLineStart('### ');
        break;
      case 'unordered-list':
        this.insertAtLineStart('- ');
        break;
      case 'ordered-list':
        this.insertAtLineStart('1. ');
        break;
      case 'quote':
        this.insertAtLineStart('> ');
        break;
      case 'code':
        this.wrapSelection('`', '`');
        break;
      case 'code-block':
        this.insertCodeBlock();
        break;
      case 'link':
        this.insertLink();
        break;
      case 'image':
        this.insertImage();
        break;
      case 'table':
        this.insertTable();
        break;
      case 'horizontal-rule':
        this.insertHorizontalRule();
        break;
      case 'undo':
        this.undo();
        break;
      case 'redo':
        this.redo();
        break;
      case 'export-html':
        this.exportAsHtml();
        break;
      case 'export-pdf':
        this.exportAsPdf();
        break;
      case 'export-markdown':
        this.exportAsMarkdown();
        break;
      default:
        console.warn(`Unknown action: ${action}`);
    }
  }

  /**
   * Wrap selected text with prefix and suffix
   * @param {string} prefix - Text to add before selection
   * @param {string} suffix - Text to add after selection
   */
  wrapSelection(prefix, suffix) {
    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    const selectedText = this.editor.value.substring(start, end);
    const beforeText = this.editor.value.substring(0, start);
    const afterText = this.editor.value.substring(end);

    let replacement;
    if (selectedText) {
      replacement = prefix + selectedText + suffix;
    } else {
      // No selection, insert with placeholder
      const placeholder = this.getPlaceholderText(prefix, suffix);
      replacement = prefix + placeholder + suffix;
    }

    this.editor.value = beforeText + replacement + afterText;
    
    // Set cursor position
    if (selectedText) {
      this.editor.setSelectionRange(start, start + replacement.length);
    } else {
      const newPos = start + prefix.length;
      const endPos = newPos + this.getPlaceholderText(prefix, suffix).length;
      this.editor.setSelectionRange(newPos, endPos);
    }

    this.editor.focus();
    this.triggerChange();
  }

  /**
   * Insert text at the beginning of the current line
   * @param {string} text - Text to insert
   */
  insertAtLineStart(text) {
    const start = this.editor.selectionStart;
    const value = this.editor.value;
    
    // Find the start of the current line
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const beforeLine = value.substring(0, lineStart);
    const currentLine = value.substring(lineStart);
    
    // Check if the line already starts with this formatting
    const currentLineContent = currentLine.replace(/^[\s]*/, ''); // Remove leading whitespace
    const formatPattern = this.getFormatPattern(text);
    
    if (formatPattern && formatPattern.test(currentLineContent)) {
      // Remove existing formatting
      const newLine = currentLineContent.replace(formatPattern, '');
      this.editor.value = beforeLine + newLine;
      this.editor.setSelectionRange(lineStart + newLine.length, lineStart + newLine.length);
    } else {
      // Add formatting
      this.editor.value = beforeLine + text + currentLine;
      this.editor.setSelectionRange(lineStart + text.length, lineStart + text.length);
    }

    this.editor.focus();
    this.triggerChange();
  }

  /**
   * Get format pattern for checking existing formatting
   * @param {string} text - The format text
   * @returns {RegExp|null} - The pattern to match
   */
  getFormatPattern(text) {
    const patterns = {
      '# ': /^# /,
      '## ': /^## /,
      '### ': /^### /,
      '- ': /^[-*+] /,
      '1. ': /^\d+\. /,
      '> ': /^> /
    };
    return patterns[text] || null;
  }

  /**
   * Insert a code block
   */
  insertCodeBlock() {
    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    const selectedText = this.editor.value.substring(start, end);
    const beforeText = this.editor.value.substring(0, start);
    const afterText = this.editor.value.substring(end);

    let codeBlock;
    if (selectedText) {
      codeBlock = `\n\`\`\`\n${selectedText}\n\`\`\`\n`;
    } else {
      codeBlock = `\n\`\`\`javascript\n// Your code here\nconsole.log('Hello, World!');\n\`\`\`\n`;
    }

    this.editor.value = beforeText + codeBlock + afterText;
    
    if (!selectedText) {
      // Position cursor inside the code block
      const newPos = start + codeBlock.indexOf('// Your code here');
      this.editor.setSelectionRange(newPos, newPos + 17); // Select placeholder text
    }

    this.editor.focus();
    this.triggerChange();
  }

  /**
   * Insert a horizontal rule
   */
  insertHorizontalRule() {
    const start = this.editor.selectionStart;
    const value = this.editor.value;
    const beforeText = value.substring(0, start);
    const afterText = value.substring(start);

    const rule = '\n\n---\n\n';
    this.editor.value = beforeText + rule + afterText;
    this.editor.setSelectionRange(start + rule.length, start + rule.length);
    
    this.editor.focus();
    this.triggerChange();
  }

  /**
   * Insert a link - opens modal
   */
  insertLink() {
    const modal = document.getElementById('link-modal');
    const linkText = document.getElementById('link-text');
    const linkUrl = document.getElementById('link-url');
    
    // Pre-fill with selected text if any
    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    const selectedText = this.editor.value.substring(start, end);
    
    if (selectedText) {
      linkText.value = selectedText;
      linkUrl.focus();
    } else {
      linkText.focus();
    }
    
    modal.classList.add('active');
    modal.classList.add('fade-in');
  }

  /**
   * Insert a image - opens modal
   */
  insertImage() {
    const modal = document.getElementById('image-modal');
    modal.classList.add('active');
    modal.classList.add('fade-in');
    
    // Focus on URL tab by default
    document.getElementById('image-url').focus();
  }

  /**
   * Insert a table - opens modal
   */
  insertTable() {
    const modal = document.getElementById('table-modal');
    modal.classList.add('active');
    modal.classList.add('fade-in');
    
    document.getElementById('table-rows').focus();
  }

  /**
   * Get placeholder text for different formats
   * @param {string} prefix - The prefix
   * @param {string} suffix - The suffix
   * @returns {string} - Placeholder text
   */
  getPlaceholderText(prefix, suffix) {
    const placeholders = {
      '**': 'bold text',
      '*': 'italic text',
      '~~': 'strikethrough text',
      '`': 'code'
    };
    
    return placeholders[prefix] || 'text';
  }

  /**
   * Save current editor state to undo stack
   */
  saveToUndoStack() {
    const state = {
      value: this.editor.value,
      selectionStart: this.editor.selectionStart,
      selectionEnd: this.editor.selectionEnd
    };

    this.undoStack.push(state);
    
    // Limit undo stack size
    if (this.undoStack.length > this.maxUndoSteps) {
      this.undoStack.shift();
    }
    
    // Clear redo stack when new action is performed
    this.redoStack = [];
    
    this.updateUndoRedoButtons();
  }

  /**
   * Undo last action
   */
  undo() {
    if (this.undoStack.length === 0) return;

    // Save current state to redo stack
    const currentState = {
      value: this.editor.value,
      selectionStart: this.editor.selectionStart,
      selectionEnd: this.editor.selectionEnd
    };
    this.redoStack.push(currentState);

    // Restore previous state
    const previousState = this.undoStack.pop();
    this.editor.value = previousState.value;
    this.editor.setSelectionRange(previousState.selectionStart, previousState.selectionEnd);
    
    this.updateUndoRedoButtons();
    this.triggerChange();
  }

  /**
   * Redo last undone action
   */
  redo() {
    if (this.redoStack.length === 0) return;

    // Save current state to undo stack
    this.saveToUndoStack();

    // Restore next state
    const nextState = this.redoStack.pop();
    this.editor.value = nextState.value;
    this.editor.setSelectionRange(nextState.selectionStart, nextState.selectionEnd);
    
    this.updateUndoRedoButtons();
    this.triggerChange();
  }

  /**
   * Update undo/redo button states
   */
  updateUndoRedoButtons() {
    const undoBtn = document.querySelector('[data-action="undo"]');
    const redoBtn = document.querySelector('[data-action="redo"]');
    
    if (undoBtn) {
      undoBtn.disabled = this.undoStack.length === 0;
      undoBtn.classList.toggle('disabled', this.undoStack.length === 0);
    }
    
    if (redoBtn) {
      redoBtn.disabled = this.redoStack.length === 0;
      redoBtn.classList.toggle('disabled', this.redoStack.length === 0);
    }
  }

  /**
   * Export content as HTML
   */
  exportAsHtml() {
    const parser = new MarkdownParser();
    const html = parser.parse(this.editor.value);
    
    const fullHtml = `<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>Exported Document</title>
    <style>
        body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 800px; margin: 0 auto; padding: 2rem; line-height: 1.6; }
        code { background: #f1f3f4; padding: 0.125rem 0.25rem; border-radius: 0.25rem; }
        pre { background: #f8f9fa; padding: 1rem; border-radius: 0.5rem; overflow-x: auto; }
        blockquote { border-left: 4px solid #0d6efd; margin: 0; padding-left: 1rem; color: #6c757d; }
        table { border-collapse: collapse; width: 100%; }
        th, td { border: 1px solid #dee2e6; padding: 0.5rem; text-align: left; }
        th { background: #f8f9fa; }
    </style>
</head>
<body>
${html}
</body>
</html>`;

    this.downloadFile(fullHtml, 'document.html', 'text/html');
  }

  /**
   * Export content as PDF (simplified - opens print dialog)
   */
  exportAsPdf() {
    const parser = new MarkdownParser();
    const html = parser.parse(this.editor.value);
    
    // Create a new window for printing
    const printWindow = window.open('', '_blank');
    printWindow.document.write(`
      <!DOCTYPE html>
      <html>
      <head>
        <title>Print Document</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 210mm; margin: 0 auto; padding: 20mm; line-height: 1.6; }
          @media print { body { margin: 0; padding: 15mm; } }
          code { background: #f1f3f4; padding: 0.125rem 0.25rem; border-radius: 0.25rem; }
          pre { background: #f8f9fa; padding: 1rem; border-radius: 0.5rem; overflow-x: auto; page-break-inside: avoid; }
          blockquote { border-left: 4px solid #333; margin: 0; padding-left: 1rem; color: #666; }
          table { border-collapse: collapse; width: 100%; page-break-inside: avoid; }
          th, td { border: 1px solid #ccc; padding: 0.5rem; text-align: left; }
          th { background: #f8f9fa; }
          h1, h2, h3, h4, h5, h6 { page-break-after: avoid; }
        </style>
      </head>
      <body>${html}</body>
      </html>
    `);
    printWindow.document.close();
    printWindow.print();
  }

  /**
   * Export content as markdown file
   */
  exportAsMarkdown() {
    this.downloadFile(this.editor.value, 'document.md', 'text/markdown');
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
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  }

  /**
   * Trigger change event on editor
   */
  triggerChange() {
    const event = new Event('input', { bubbles: true });
    this.editor.dispatchEvent(event);
  }

  /**
   * Setup tooltip functionality
   */
  setupTooltips() {
    const buttons = document.querySelectorAll('.toolbar-btn[title]');
    
    buttons.forEach(button => {
      let tooltip = null;
      
      button.addEventListener('mouseenter', (e) => {
        const title = button.getAttribute('title');
        if (!title) return;
        
        tooltip = document.createElement('div');
        tooltip.className = 'tooltip';
        tooltip.textContent = title;
        tooltip.style.cssText = `
          position: absolute;
          background: var(--bg-primary);
          color: var(--text-primary);
          padding: 0.25rem 0.5rem;
          border-radius: var(--border-radius-sm);
          font-size: 0.75rem;
          border: 1px solid var(--border-color);
          box-shadow: var(--shadow-md);
          z-index: 1000;
          pointer-events: none;
          white-space: nowrap;
        `;
        
        document.body.appendChild(tooltip);
        
        const rect = button.getBoundingClientRect();
        const tooltipRect = tooltip.getBoundingClientRect();
        
        tooltip.style.left = `${rect.left + (rect.width - tooltipRect.width) / 2}px`;
        tooltip.style.top = `${rect.bottom + 5}px`;
      });
      
      button.addEventListener('mouseleave', () => {
        if (tooltip) {
          document.body.removeChild(tooltip);
          tooltip = null;
        }
      });
    });
  }

  /**
   * Handle keyboard shortcuts
   * @param {KeyboardEvent} e - The keyboard event
   */
  handleKeyboardShortcut(e) {
    // Check for Ctrl/Cmd key combinations
    const ctrlKey = e.ctrlKey || e.metaKey;
    
    if (!ctrlKey) return false;
    
    switch (e.key.toLowerCase()) {
      case 'b':
        e.preventDefault();
        this.handleAction('bold');
        return true;
      case 'i':
        e.preventDefault();
        this.handleAction('italic');
        return true;
      case 'k':
        e.preventDefault();
        this.handleAction('link');
        return true;
      case 'z':
        e.preventDefault();
        if (e.shiftKey) {
          this.handleAction('redo');
        } else {
          this.handleAction('undo');
        }
        return true;
      case 'y':
        e.preventDefault();
        this.handleAction('redo');
        return true;
      default:
        return false;
    }
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ToolbarController;
}
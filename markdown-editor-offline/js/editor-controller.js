/**
 * Editor Controller - Manages editor state, events, and real-time functionality
 */
class EditorController {
  constructor(editorElement, previewElement) {
    this.editor = editorElement;
    this.preview = previewElement;
    this.parser = new MarkdownParser();
    this.isTyping = false;
    this.typingTimer = null;
    this.syncScrolling = true;
    this.autoSave = true;
    this.autoSaveInterval = 5000; // 5 seconds
    this.autoSaveTimer = null;
    this.lastSavedContent = '';
    
    this.setupEventListeners();
    this.setupAutoSave();
    this.setupTabSupport();
    this.updateStats();
    this.updatePreview();
  }

  /**
   * Set up event listeners for the editor
   */
  setupEventListeners() {
    // Input events for live preview
    this.editor.addEventListener('input', (e) => {
      this.handleInput(e);
    });

    // Scroll synchronization
    this.editor.addEventListener('scroll', () => {
      if (this.syncScrolling) {
        this.syncScroll();
      }
    });

    // Selection change for cursor position
    this.editor.addEventListener('selectionchange', () => {
      this.updateCursorPosition();
    });

    // Keydown for special handling
    this.editor.addEventListener('keydown', (e) => {
      this.handleKeyDown(e);
    });

    // Focus/blur events
    this.editor.addEventListener('focus', () => {
      this.editor.classList.add('focused');
    });

    this.editor.addEventListener('blur', () => {
      this.editor.classList.remove('focused');
    });

    // Handle sync button
    const syncBtn = document.querySelector('.preview-sync-btn');
    if (syncBtn) {
      syncBtn.addEventListener('click', () => {
        this.toggleSyncScrolling();
      });
    }

    // Window resize for responsive handling
    window.addEventListener('resize', () => {
      this.handleResize();
    });

    // Page visibility change for auto-save
    document.addEventListener('visibilitychange', () => {
      if (document.hidden && this.hasUnsavedChanges()) {
        this.saveToLocalStorage();
      }
    });

    // Beforeunload warning for unsaved changes
    window.addEventListener('beforeunload', (e) => {
      if (this.hasUnsavedChanges()) {
        e.preventDefault();
        e.returnValue = '';
      }
    });
  }

  /**
   * Handle input events with debouncing
   * @param {Event} e - Input event
   */
  handleInput(e) {
    this.isTyping = true;
    
    // Clear previous timer
    if (this.typingTimer) {
      clearTimeout(this.typingTimer);
    }

    // Update immediately for small changes, debounce for larger ones
    const inputLength = e.target.value.length;
    const delay = inputLength > 1000 ? 500 : 300;

    // Set timer for debounced update
    this.typingTimer = setTimeout(() => {
      this.isTyping = false;
      this.updatePreview();
      this.updateStats();
      
      // Mark as having unsaved changes
      this.markUnsaved();
      
      // Reset auto-save timer
      this.resetAutoSaveTimer();
    }, delay);

    // Always update stats immediately
    this.updateStats();
  }

  /**
   * Handle keydown events for special functionality
   * @param {KeyboardEvent} e - Keyboard event
   */
  handleKeyDown(e) {
    // Handle Tab key for indentation
    if (e.key === 'Tab') {
      e.preventDefault();
      this.handleTab(e.shiftKey);
      return;
    }

    // Handle Enter key for list continuation
    if (e.key === 'Enter') {
      this.handleEnter(e);
    }

    // Handle Escape key to close modals
    if (e.key === 'Escape') {
      this.closeAllModals();
    }

    // Auto-pair brackets and quotes
    this.handleAutoPairing(e);
  }

  /**
   * Handle tab indentation
   * @param {boolean} shiftKey - Whether shift key is pressed
   */
  handleTab(shiftKey) {
    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    const value = this.editor.value;
    const selectedText = value.substring(start, end);

    if (selectedText.includes('\n')) {
      // Multi-line selection: indent/outdent all lines
      const lines = selectedText.split('\n');
      let newText;
      
      if (shiftKey) {
        // Remove indentation
        newText = lines.map(line => line.replace(/^  /, '')).join('\n');
      } else {
        // Add indentation
        newText = lines.map(line => '  ' + line).join('\n');
      }
      
      this.editor.value = value.substring(0, start) + newText + value.substring(end);
      this.editor.setSelectionRange(start, start + newText.length);
    } else {
      // Single line or no selection: insert/remove tab
      if (shiftKey) {
        // Remove indentation if at beginning of whitespace
        const lineStart = value.lastIndexOf('\n', start - 1) + 1;
        const beforeCursor = value.substring(lineStart, start);
        if (/^  /.test(beforeCursor)) {
          this.editor.value = value.substring(0, start - 2) + value.substring(start);
          this.editor.setSelectionRange(start - 2, end - 2);
        }
      } else {
        // Insert two spaces
        this.editor.value = value.substring(0, start) + '  ' + value.substring(end);
        this.editor.setSelectionRange(start + 2, start + 2);
      }
    }

    this.triggerInput();
  }

  /**
   * Handle Enter key for smart list continuation
   * @param {KeyboardEvent} e - Keyboard event
   */
  handleEnter(e) {
    const start = this.editor.selectionStart;
    const value = this.editor.value;
    const lineStart = value.lastIndexOf('\n', start - 1) + 1;
    const currentLine = value.substring(lineStart, start);
    
    // Check for list patterns
    const unorderedListMatch = currentLine.match(/^(\s*)[-*+]\s/);
    const orderedListMatch = currentLine.match(/^(\s*)(\d+)\.\s/);
    const quoteMatch = currentLine.match(/^(\s*)>\s/);

    if (unorderedListMatch) {
      const indent = unorderedListMatch[1];
      const bullet = currentLine.match(/[-*+]/)[0];
      
      // If the line is just the bullet, remove it
      if (currentLine.trim() === `${bullet}`) {
        e.preventDefault();
        const newStart = lineStart;
        this.editor.value = value.substring(0, newStart) + value.substring(start);
        this.editor.setSelectionRange(newStart, newStart);
      } else {
        e.preventDefault();
        const newLine = `\n${indent}${bullet} `;
        this.editor.value = value.substring(0, start) + newLine + value.substring(start);
        this.editor.setSelectionRange(start + newLine.length, start + newLine.length);
      }
      this.triggerInput();
    } else if (orderedListMatch) {
      const indent = orderedListMatch[1];
      const number = parseInt(orderedListMatch[2]) + 1;
      
      // If the line is just the number, remove it
      if (currentLine.trim() === `${orderedListMatch[2]}.`) {
        e.preventDefault();
        const newStart = lineStart;
        this.editor.value = value.substring(0, newStart) + value.substring(start);
        this.editor.setSelectionRange(newStart, newStart);
      } else {
        e.preventDefault();
        const newLine = `\n${indent}${number}. `;
        this.editor.value = value.substring(0, start) + newLine + value.substring(start);
        this.editor.setSelectionRange(start + newLine.length, start + newLine.length);
      }
      this.triggerInput();
    } else if (quoteMatch) {
      const indent = quoteMatch[1];
      
      // If the line is just the quote, remove it
      if (currentLine.trim() === '>') {
        e.preventDefault();
        const newStart = lineStart;
        this.editor.value = value.substring(0, newStart) + value.substring(start);
        this.editor.setSelectionRange(newStart, newStart);
      } else {
        e.preventDefault();
        const newLine = `\n${indent}> `;
        this.editor.value = value.substring(0, start) + newLine + value.substring(start);
        this.editor.setSelectionRange(start + newLine.length, start + newLine.length);
      }
      this.triggerInput();
    }
  }

  /**
   * Handle auto-pairing of brackets and quotes
   * @param {KeyboardEvent} e - Keyboard event
   */
  handleAutoPairing(e) {
    const pairs = {
      '(': ')',
      '[': ']',
      '{': '}',
      '"': '"',
      "'": "'",
      '`': '`'
    };

    const char = e.key;
    if (!pairs[char]) return;

    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    const value = this.editor.value;
    const selectedText = value.substring(start, end);

    // Skip auto-pairing if there's no selection and next character is alphanumeric
    if (start === end) {
      const nextChar = value.charAt(start);
      if (/\w/.test(nextChar)) return;
    }

    e.preventDefault();

    if (selectedText) {
      // Wrap selection
      const newText = char + selectedText + pairs[char];
      this.editor.value = value.substring(0, start) + newText + value.substring(end);
      this.editor.setSelectionRange(start + 1, start + 1 + selectedText.length);
    } else {
      // Insert pair
      const newText = char + pairs[char];
      this.editor.value = value.substring(0, start) + newText + value.substring(start);
      this.editor.setSelectionRange(start + 1, start + 1);
    }

    this.triggerInput();
  }

  /**
   * Update the markdown preview
   */
  updatePreview() {
    if (!this.preview) return;

    const markdown = this.editor.value;
    const html = this.parser.parse(markdown);
    
    // Update preview content
    this.preview.innerHTML = html;
    
    // Apply syntax highlighting if Prism is available
    if (window.Prism) {
      window.Prism.highlightAllUnder(this.preview);
    }
    
    // Add table classes for styling
    const tables = this.preview.querySelectorAll('table');
    tables.forEach(table => {
      table.classList.add('table');
    });

    // Emit preview update event
    this.emitEvent('previewUpdated', { html, markdown });
  }

  /**
   * Update editor statistics
   */
  updateStats() {
    const markdown = this.editor.value;
    const wordCount = this.parser.getWordCount(markdown);
    const charCount = this.parser.getCharacterCount(markdown);
    
    // Update word count display
    const wordCountEl = document.querySelector('.word-count');
    if (wordCountEl) {
      wordCountEl.textContent = `${wordCount} word${wordCount !== 1 ? 's' : ''}`;
    }
    
    // Update character count display
    const charCountEl = document.querySelector('.char-count');
    if (charCountEl) {
      charCountEl.textContent = `${charCount} character${charCount !== 1 ? 's' : ''}`;
    }
    
    // Update cursor position
    this.updateCursorPosition();
  }

  /**
   * Update cursor position display
   */
  updateCursorPosition() {
    const position = this.editor.selectionStart;
    const value = this.editor.value;
    const lines = value.substring(0, position).split('\n');
    const line = lines.length;
    const column = lines[lines.length - 1].length + 1;
    
    const cursorPosEl = document.querySelector('.cursor-position');
    if (cursorPosEl) {
      cursorPosEl.textContent = `Line ${line}, Column ${column}`;
    }
  }

  /**
   * Synchronize scrolling between editor and preview
   */
  syncScroll() {
    if (!this.preview || this.isTyping) return;

    const editorScrollTop = this.editor.scrollTop;
    const editorScrollHeight = this.editor.scrollHeight - this.editor.clientHeight;
    const scrollPercentage = editorScrollHeight > 0 ? editorScrollTop / editorScrollHeight : 0;
    
    const previewScrollHeight = this.preview.scrollHeight - this.preview.clientHeight;
    const previewScrollTop = previewScrollHeight * scrollPercentage;
    
    this.preview.scrollTop = previewScrollTop;
  }

  /**
   * Toggle scroll synchronization
   */
  toggleSyncScrolling() {
    this.syncScrolling = !this.syncScrolling;
    
    const syncBtn = document.querySelector('.preview-sync-btn');
    if (syncBtn) {
      syncBtn.classList.toggle('active', this.syncScrolling);
      syncBtn.title = this.syncScrolling ? 'Disable sync scrolling' : 'Enable sync scrolling';
    }
  }

  /**
   * Set up auto-save functionality
   */
  setupAutoSave() {
    if (!this.autoSave) return;

    // Load saved content
    this.loadFromLocalStorage();
    
    // Set up auto-save timer
    this.resetAutoSaveTimer();
  }

  /**
   * Reset auto-save timer
   */
  resetAutoSaveTimer() {
    if (this.autoSaveTimer) {
      clearTimeout(this.autoSaveTimer);
    }

    if (this.autoSave) {
      this.autoSaveTimer = setTimeout(() => {
        if (this.hasUnsavedChanges()) {
          this.saveToLocalStorage();
        }
      }, this.autoSaveInterval);
    }
  }

  /**
   * Save content to localStorage
   */
  saveToLocalStorage() {
    try {
      const content = this.editor.value;
      localStorage.setItem('markdown-editor-content', content);
      localStorage.setItem('markdown-editor-timestamp', Date.now().toString());
      
      this.lastSavedContent = content;
      this.updateSaveStatus('Auto-saved ' + new Date().toLocaleTimeString());
      
    } catch (error) {
      console.warn('Failed to save to localStorage:', error);
    }
  }

  /**
   * Load content from localStorage
   */
  loadFromLocalStorage() {
    try {
      const content = localStorage.getItem('markdown-editor-content');
      const timestamp = localStorage.getItem('markdown-editor-timestamp');
      
      if (content && content !== this.editor.value) {
        // Show restore option if there's saved content
        if (timestamp) {
          const savedDate = new Date(parseInt(timestamp));
          const shouldRestore = confirm(
            `Found auto-saved content from ${savedDate.toLocaleString()}. Restore it?`
          );
          
          if (shouldRestore) {
            this.editor.value = content;
            this.lastSavedContent = content;
            this.updatePreview();
            this.updateStats();
            this.updateSaveStatus('Restored from ' + savedDate.toLocaleTimeString());
          }
        }
      }
    } catch (error) {
      console.warn('Failed to load from localStorage:', error);
    }
  }

  /**
   * Check if there are unsaved changes
   * @returns {boolean} - True if there are unsaved changes
   */
  hasUnsavedChanges() {
    return this.editor.value !== this.lastSavedContent;
  }

  /**
   * Mark content as unsaved
   */
  markUnsaved() {
    this.updateSaveStatus('Unsaved changes');
  }

  /**
   * Update save status display
   * @param {string} status - Status message
   */
  updateSaveStatus(status) {
    const statusEl = document.querySelector('.file-status');
    if (statusEl) {
      statusEl.textContent = status;
    }
    
    const lastSavedEl = document.querySelector('.last-saved');
    if (lastSavedEl && status.includes('saved')) {
      lastSavedEl.textContent = status;
    }
  }

  /**
   * Set up tab support for better accessibility
   */
  setupTabSupport() {
    // Allow tab to be captured in the editor
    this.editor.addEventListener('keydown', (e) => {
      if (e.key === 'Tab') {
        e.stopPropagation();
      }
    });
  }

  /**
   * Handle window resize
   */
  handleResize() {
    // Recalculate scroll sync if needed
    if (this.syncScrolling) {
      setTimeout(() => this.syncScroll(), 100);
    }
  }

  /**
   * Close all modals
   */
  closeAllModals() {
    const modals = document.querySelectorAll('.modal.active');
    modals.forEach(modal => {
      modal.classList.remove('active');
    });
  }

  /**
   * Trigger input event
   */
  triggerInput() {
    const event = new Event('input', { bubbles: true });
    this.editor.dispatchEvent(event);
  }

  /**
   * Emit custom events
   * @param {string} eventName - Event name
   * @param {Object} detail - Event detail
   */
  emitEvent(eventName, detail) {
    const event = new CustomEvent(eventName, { detail });
    this.editor.dispatchEvent(event);
  }

  /**
   * Get editor content
   * @returns {string} - Current editor content
   */
  getContent() {
    return this.editor.value;
  }

  /**
   * Set editor content
   * @param {string} content - Content to set
   */
  setContent(content) {
    this.editor.value = content;
    this.updatePreview();
    this.updateStats();
    this.markUnsaved();
  }

  /**
   * Insert text at cursor position
   * @param {string} text - Text to insert
   */
  insertText(text) {
    const start = this.editor.selectionStart;
    const end = this.editor.selectionEnd;
    const value = this.editor.value;
    
    this.editor.value = value.substring(0, start) + text + value.substring(end);
    this.editor.setSelectionRange(start + text.length, start + text.length);
    this.editor.focus();
    this.triggerInput();
  }

  /**
   * Clear all content
   */
  clear() {
    this.editor.value = '';
    this.updatePreview();
    this.updateStats();
    this.markUnsaved();
    this.editor.focus();
  }

  /**
   * Focus the editor
   */
  focus() {
    this.editor.focus();
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = EditorController;
}
/**
 * Preview Controller - Manages the markdown preview panel
 */
class PreviewController {
  constructor(previewElement) {
    this.preview = previewElement;
    this.parser = new MarkdownParser();
    this.isScrolling = false;
    this.scrollTimeout = null;
    this.renderQueue = [];
    this.isRendering = false;
    
    this.setupEventListeners();
    this.setupMarkdownStyles();
  }

  /**
   * Set up event listeners for the preview panel
   */
  setupEventListeners() {
    if (!this.preview) return;

    // Handle clicks on preview content
    this.preview.addEventListener('click', (e) => {
      this.handlePreviewClick(e);
    });

    // Handle scroll events
    this.preview.addEventListener('scroll', () => {
      this.handleScroll();
    });

    // Handle copy events for code blocks
    this.preview.addEventListener('click', (e) => {
      if (e.target.classList.contains('code-copy-btn')) {
        this.copyCodeBlock(e.target);
      }
    });

    // Handle image loading errors
    this.preview.addEventListener('error', (e) => {
      if (e.target.tagName === 'IMG') {
        this.handleImageError(e.target);
      }
    }, true);

    // Handle table interactions
    this.preview.addEventListener('dblclick', (e) => {
      if (e.target.closest('table')) {
        this.handleTableDoubleClick(e);
      }
    });

    // Context menu for preview content
    this.preview.addEventListener('contextmenu', (e) => {
      this.handleContextMenu(e);
    });
  }

  /**
   * Render markdown content to the preview
   * @param {string} markdown - The markdown content to render
   */
  render(markdown) {
    // Queue the render operation to avoid blocking
    this.renderQueue.push(markdown);
    
    if (!this.isRendering) {
      this.processRenderQueue();
    }
  }

  /**
   * Process the render queue
   */
  async processRenderQueue() {
    if (this.renderQueue.length === 0) {
      this.isRendering = false;
      return;
    }

    this.isRendering = true;
    
    // Get the latest markdown from the queue
    const markdown = this.renderQueue.pop();
    this.renderQueue = []; // Clear queue since we're processing the latest

    try {
      await this.renderContent(markdown);
    } catch (error) {
      console.error('Error rendering markdown:', error);
      this.showError('Failed to render markdown content');
    }

    // Process any new items that might have been added
    setTimeout(() => this.processRenderQueue(), 0);
  }

  /**
   * Actually render the content
   * @param {string} markdown - The markdown content
   */
  async renderContent(markdown) {
    if (!this.preview) return;

    // Store scroll position
    const scrollTop = this.preview.scrollTop;
    const scrollLeft = this.preview.scrollLeft;

    // Parse markdown to HTML
    const html = this.parser.parse(markdown);
    
    // Update preview content
    this.preview.innerHTML = html;

    // Apply enhancements
    await this.applyEnhancements();

    // Restore scroll position
    this.preview.scrollTop = scrollTop;
    this.preview.scrollLeft = scrollLeft;

    // Emit render complete event
    this.emitEvent('renderComplete', { markdown, html });
  }

  /**
   * Apply various enhancements to the rendered content
   */
  async applyEnhancements() {
    // Apply syntax highlighting
    this.applySyntaxHighlighting();
    
    // Enhance tables
    this.enhanceTables();
    
    // Add copy buttons to code blocks
    this.addCopyButtons();
    
    // Process math expressions (if MathJax is available)
    this.processMath();
    
    // Add click handlers for external links
    this.processExternalLinks();
    
    // Add anchor links to headers
    this.addHeaderAnchors();
    
    // Process task lists
    this.processTaskLists();
    
    // Lazy load images
    this.setupLazyLoading();
  }

  /**
   * Apply syntax highlighting to code blocks
   */
  applySyntaxHighlighting() {
    if (!window.Prism) return;

    const codeBlocks = this.preview.querySelectorAll('pre code');
    codeBlocks.forEach(block => {
      // Remove existing highlighting
      block.className = block.className.replace(/\blanguage-\S+/g, '');
      
      // Re-apply highlighting
      window.Prism.highlightElement(block);
    });
  }

  /**
   * Enhance tables with better styling and functionality
   */
  enhanceTables() {
    const tables = this.preview.querySelectorAll('table');
    
    tables.forEach(table => {
      // Add responsive wrapper
      if (!table.parentElement.classList.contains('table-wrapper')) {
        const wrapper = document.createElement('div');
        wrapper.className = 'table-wrapper';
        table.parentNode.insertBefore(wrapper, table);
        wrapper.appendChild(table);
      }
      
      // Add table classes
      table.classList.add('table');
      
      // Add sortable functionality (basic)
      this.makeTableSortable(table);
    });
  }

  /**
   * Make table sortable
   * @param {HTMLTableElement} table - The table element
   */
  makeTableSortable(table) {
    const headers = table.querySelectorAll('th');
    
    headers.forEach((header, index) => {
      header.style.cursor = 'pointer';
      header.title = 'Click to sort';
      
      header.addEventListener('click', () => {
        this.sortTable(table, index);
      });
    });
  }

  /**
   * Sort table by column
   * @param {HTMLTableElement} table - The table element
   * @param {number} columnIndex - Column index to sort by
   */
  sortTable(table, columnIndex) {
    const tbody = table.querySelector('tbody');
    if (!tbody) return;

    const rows = Array.from(tbody.querySelectorAll('tr'));
    const isNumeric = rows.every(row => {
      const cell = row.cells[columnIndex];
      return cell && !isNaN(parseFloat(cell.textContent.trim()));
    });

    const direction = table.dataset.sortDirection === 'asc' ? 'desc' : 'asc';
    table.dataset.sortDirection = direction;

    rows.sort((a, b) => {
      const aText = a.cells[columnIndex]?.textContent.trim() || '';
      const bText = b.cells[columnIndex]?.textContent.trim() || '';

      let comparison;
      if (isNumeric) {
        comparison = parseFloat(aText) - parseFloat(bText);
      } else {
        comparison = aText.localeCompare(bText);
      }

      return direction === 'asc' ? comparison : -comparison;
    });

    // Clear tbody and append sorted rows
    tbody.innerHTML = '';
    rows.forEach(row => tbody.appendChild(row));

    // Update header indicators
    const headers = table.querySelectorAll('th');
    headers.forEach((header, index) => {
      header.classList.remove('sort-asc', 'sort-desc');
      if (index === columnIndex) {
        header.classList.add(`sort-${direction}`);
      }
    });
  }

  /**
   * Add copy buttons to code blocks
   */
  addCopyButtons() {
    const codeBlocks = this.preview.querySelectorAll('.code-block');
    
    codeBlocks.forEach(block => {
      const existingBtn = block.querySelector('.code-copy-btn');
      if (existingBtn) return; // Already has copy button

      const copyBtn = document.createElement('button');
      copyBtn.className = 'code-copy-btn';
      copyBtn.innerHTML = '<i class="fas fa-copy"></i>';
      copyBtn.title = 'Copy code';
      copyBtn.addEventListener('click', () => this.copyCodeBlock(copyBtn));

      const header = block.querySelector('.code-block-header');
      if (header) {
        header.appendChild(copyBtn);
      }
    });
  }

  /**
   * Copy code block content to clipboard
   * @param {HTMLElement} button - The copy button
   */
  async copyCodeBlock(button) {
    const codeBlock = button.closest('.code-block');
    if (!codeBlock) return;

    const code = codeBlock.querySelector('code');
    if (!code) return;

    try {
      await navigator.clipboard.writeText(code.textContent);
      
      // Show success feedback
      button.classList.add('copied');
      button.innerHTML = '<i class="fas fa-check"></i>';
      
      setTimeout(() => {
        button.classList.remove('copied');
        button.innerHTML = '<i class="fas fa-copy"></i>';
      }, 2000);
    } catch (error) {
      // Fallback for older browsers
      this.fallbackCopyToClipboard(code.textContent);
      button.classList.add('copied');
      setTimeout(() => button.classList.remove('copied'), 2000);
    }
  }

  /**
   * Fallback copy method for older browsers
   * @param {string} text - Text to copy
   */
  fallbackCopyToClipboard(text) {
    const textArea = document.createElement('textarea');
    textArea.value = text;
    textArea.style.position = 'fixed';
    textArea.style.opacity = '0';
    document.body.appendChild(textArea);
    textArea.focus();
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
  }

  /**
   * Process math expressions (if MathJax is available)
   */
  processMath() {
    if (window.MathJax && window.MathJax.typesetPromise) {
      window.MathJax.typesetPromise([this.preview]).catch(error => {
        console.warn('MathJax error:', error);
      });
    }
  }

  /**
   * Process external links to open in new tab
   */
  processExternalLinks() {
    const links = this.preview.querySelectorAll('a[href]');
    
    links.forEach(link => {
      const href = link.getAttribute('href');
      
      // Check if it's an external link
      if (href.startsWith('http') && !href.includes(window.location.hostname)) {
        link.setAttribute('target', '_blank');
        link.setAttribute('rel', 'noopener noreferrer');
        
        // Add external link icon
        if (!link.querySelector('.external-link-icon')) {
          const icon = document.createElement('i');
          icon.className = 'fas fa-external-link-alt external-link-icon';
          icon.style.marginLeft = '0.25rem';
          icon.style.fontSize = '0.75em';
          link.appendChild(icon);
        }
      }
    });
  }

  /**
   * Add anchor links to headers
   */
  addHeaderAnchors() {
    const headers = this.preview.querySelectorAll('h1, h2, h3, h4, h5, h6');
    
    headers.forEach(header => {
      if (!header.id) return;

      // Remove existing anchor
      const existingAnchor = header.querySelector('.header-anchor');
      if (existingAnchor) {
        existingAnchor.remove();
      }

      // Add new anchor
      const anchor = document.createElement('a');
      anchor.className = 'header-anchor';
      anchor.href = `#${header.id}`;
      anchor.innerHTML = '<i class="fas fa-link"></i>';
      anchor.title = 'Link to this heading';
      anchor.style.cssText = `
        margin-left: 0.5rem;
        opacity: 0;
        transition: opacity 0.2s;
        text-decoration: none;
        color: var(--text-muted);
      `;

      header.appendChild(anchor);

      // Show anchor on hover
      header.addEventListener('mouseenter', () => {
        anchor.style.opacity = '1';
      });

      header.addEventListener('mouseleave', () => {
        anchor.style.opacity = '0';
      });
    });
  }

  /**
   * Process task lists (GitHub-style checkboxes)
   */
  processTaskLists() {
    const listItems = this.preview.querySelectorAll('li');
    
    listItems.forEach(item => {
      const text = item.textContent.trim();
      
      if (text.startsWith('[ ]') || text.startsWith('[x]') || text.startsWith('[X]')) {
        const isChecked = text.startsWith('[x]') || text.startsWith('[X]');
        const taskText = text.substring(3).trim();
        
        // Create checkbox
        const checkbox = document.createElement('input');
        checkbox.type = 'checkbox';
        checkbox.checked = isChecked;
        checkbox.disabled = true; // Read-only in preview
        checkbox.style.marginRight = '0.5rem';
        
        // Update item content
        item.innerHTML = '';
        item.appendChild(checkbox);
        item.appendChild(document.createTextNode(taskText));
        
        // Add task list styling
        item.classList.add('task-list-item');
        item.style.listStyle = 'none';
      }
    });
  }

  /**
   * Set up lazy loading for images
   */
  setupLazyLoading() {
    const images = this.preview.querySelectorAll('img');
    
    if ('IntersectionObserver' in window) {
      const imageObserver = new IntersectionObserver((entries) => {
        entries.forEach(entry => {
          if (entry.isIntersecting) {
            const img = entry.target;
            if (img.dataset.src) {
              img.src = img.dataset.src;
              img.removeAttribute('data-src');
              imageObserver.unobserve(img);
            }
          }
        });
      });

      images.forEach(img => {
        if (img.src && !img.complete) {
          img.dataset.src = img.src;
          img.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZGRkIi8+PHRleHQgeD0iNTAlIiB5PSI1MCUiIGZvbnQtc2l6ZT0iMTgiIGZpbGw9IiM5OTkiIGR5PSIuM2VtIiB0ZXh0LWFuY2hvcj0ibWlkZGxlIj5Mb2FkaW5nLi4uPC90ZXh0Pjwvc3ZnPg==';
          imageObserver.observe(img);
        }
      });
    }
  }

  /**
   * Handle clicks in the preview
   * @param {Event} e - Click event
   */
  handlePreviewClick(e) {
    // Handle anchor links
    if (e.target.closest('a[href^="#"]')) {
      e.preventDefault();
      const href = e.target.closest('a').getAttribute('href');
      const target = this.preview.querySelector(href);
      if (target) {
        target.scrollIntoView({ behavior: 'smooth' });
      }
    }
  }

  /**
   * Handle scroll events
   */
  handleScroll() {
    this.isScrolling = true;
    
    if (this.scrollTimeout) {
      clearTimeout(this.scrollTimeout);
    }
    
    this.scrollTimeout = setTimeout(() => {
      this.isScrolling = false;
    }, 150);
  }

  /**
   * Handle table double-click for editing
   * @param {Event} e - Double-click event
   */
  handleTableDoubleClick(e) {
    const cell = e.target.closest('td, th');
    if (!cell) return;

    // For now, just show a tooltip
    // In a full implementation, this could open an inline editor
    const tooltip = document.createElement('div');
    tooltip.textContent = 'Table editing not implemented in preview mode';
    tooltip.style.cssText = `
      position: absolute;
      background: var(--bg-primary);
      border: 1px solid var(--border-color);
      padding: 0.5rem;
      border-radius: 0.25rem;
      font-size: 0.75rem;
      z-index: 1000;
      pointer-events: none;
    `;
    
    document.body.appendChild(tooltip);
    
    const rect = cell.getBoundingClientRect();
    tooltip.style.left = `${rect.left}px`;
    tooltip.style.top = `${rect.bottom + 5}px`;
    
    setTimeout(() => {
      if (tooltip.parentNode) {
        tooltip.parentNode.removeChild(tooltip);
      }
    }, 2000);
  }

  /**
   * Handle context menu
   * @param {Event} e - Context menu event
   */
  handleContextMenu(e) {
    // For now, allow default behavior
    // Could be extended to show custom context menu
  }

  /**
   * Handle image loading errors
   * @param {HTMLImageElement} img - The image element
   */
  handleImageError(img) {
    img.src = 'data:image/svg+xml;base64,PHN2ZyB3aWR0aD0iMzIwIiBoZWlnaHQ9IjIwMCIgeG1sbnM9Imh0dHA6Ly93d3cudzMub3JnLzIwMDAvc3ZnIj48cmVjdCB3aWR0aD0iMTAwJSIgaGVpZ2h0PSIxMDAlIiBmaWxsPSIjZjhmOWZhIiBzdHJva2U9IiNkZWUyZTYiIHN0cm9rZS13aWR0aD0iMiIvPjx0ZXh0IHg9IjUwJSIgeT0iNTAlIiBmb250LXNpemU9IjE4IiBmaWxsPSIjNmM3NTdkIiBkeT0iLjNlbSIgdGV4dC1hbmNob3I9Im1pZGRsZSI+SW1hZ2UgZmFpbGVkIHRvIGxvYWQ8L3RleHQ+PC9zdmc+';
    img.alt = 'Failed to load image';
    img.title = 'Image failed to load';
  }

  /**
   * Set up markdown-specific styles
   */
  setupMarkdownStyles() {
    if (!this.preview) return;

    // Add base markdown styling class
    this.preview.classList.add('markdown-content');
    
    // Inject additional styles if needed
    const style = document.createElement('style');
    style.textContent = `
      .markdown-content h1, .markdown-content h2 {
        border-bottom: 1px solid var(--border-color);
        padding-bottom: 0.5rem;
      }
      
      .markdown-content table {
        border-collapse: collapse;
        margin: 1rem 0;
        width: 100%;
      }
      
      .markdown-content th.sort-asc::after {
        content: " ↑";
        color: var(--accent-primary);
      }
      
      .markdown-content th.sort-desc::after {
        content: " ↓";
        color: var(--accent-primary);
      }
      
      .table-wrapper {
        overflow-x: auto;
        margin: 1rem 0;
      }
      
      .task-list-item {
        margin: 0.25rem 0;
      }
      
      .external-link-icon {
        opacity: 0.7;
      }
    `;
    
    if (!document.querySelector('#preview-styles')) {
      style.id = 'preview-styles';
      document.head.appendChild(style);
    }
  }

  /**
   * Show error message in preview
   * @param {string} message - Error message
   */
  showError(message) {
    if (!this.preview) return;

    this.preview.innerHTML = `
      <div class="preview-error">
        <i class="fas fa-exclamation-triangle"></i>
        <h3>Preview Error</h3>
        <p>${message}</p>
      </div>
    `;
  }

  /**
   * Clear the preview
   */
  clear() {
    if (this.preview) {
      this.preview.innerHTML = '';
    }
  }

  /**
   * Get the current preview HTML
   * @returns {string} - Current preview HTML
   */
  getHtml() {
    return this.preview ? this.preview.innerHTML : '';
  }

  /**
   * Emit custom events
   * @param {string} eventName - Event name
   * @param {Object} detail - Event detail
   */
  emitEvent(eventName, detail) {
    const event = new CustomEvent(eventName, { detail });
    this.preview.dispatchEvent(event);
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = PreviewController;
}
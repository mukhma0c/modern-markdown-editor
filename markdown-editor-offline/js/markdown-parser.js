/**
 * Markdown Parser - Converts markdown text to HTML
 * Supports all common markdown features plus some extensions
 */
class MarkdownParser {
  constructor() {
    this.setupRegexPatterns();
  }

  setupRegexPatterns() {
    // Block-level patterns
    this.blockPatterns = {
      // Headers (# ## ### etc.)
      header: /^(#{1,6})\s+(.+)$/gm,
      
      // Code blocks (```language)
      codeBlock: /^```(\w*)\n([\s\S]*?)^```$/gm,
      
      // Blockquotes (> text)
      blockquote: /^>\s+(.+)$/gm,
      
      // Horizontal rules (--- or ***)
      horizontalRule: /^(?:---|\*\*\*|___)\s*$/gm,
      
      // Unordered lists (- * +)
      unorderedList: /^(\s*)[-*+]\s+(.+)$/gm,
      
      // Ordered lists (1. 2. 3.)
      orderedList: /^(\s*)(\d+)\.\s+(.+)$/gm,
      
      // Tables
      table: /^\|(.+)\|\s*\n\|[-\s|:]+\|\s*\n((?:\|.+\|\s*\n?)*)/gm,
      
      // Paragraphs (anything not caught by other patterns)
      paragraph: /^(?!#|```|\||>|-|\*|\+|\d+\.|___CODEBLOCK_|\s*$)(.+)$/gm
    };

    // Inline patterns
    this.inlinePatterns = {
      // Bold (**text** or __text__)
      bold: /(\*\*|__)((?:(?!\1).)+)\1/g,
      
      // Italic (*text* or _text_)
      italic: /(\*|_)((?:(?!\1).)+)\1/g,
      
      // Strikethrough (~~text~~)
      strikethrough: /~~((?:(?!~~).)+)~~/g,
      
      // Inline code (`code`)
      inlineCode: /`([^`]+)`/g,
      
      // Links ([text](url) or [text](url "title"))
      link: /\[([^\]]+)\]\(([^)]+?)(?:\s+"([^"]*)")?\)/g,
      
      // Images (![alt](src) or ![alt](src "title"))
      image: /!\[([^\]]*)\]\(([^)]+?)(?:\s+"([^"]*)")?\)/g,
      
      // Autolinks (<url> or <email>)
      autolink: /<((?:https?:\/\/|mailto:)[^>]+)>/g,
      
      // Line breaks (two spaces at end of line)
      lineBreak: /  \n/g
    };
  }

  /**
   * Parse markdown text to HTML
   * @param {string} markdown - The markdown text to parse
   * @returns {string} - The resulting HTML
   */
  parse(markdown) {
    if (!markdown || typeof markdown !== 'string') {
      return '';
    }

    let html = markdown;

    // First, handle code blocks to protect them from other parsing
    const codeBlocks = [];
    html = html.replace(this.blockPatterns.codeBlock, (match, language, code) => {
      const placeholder = `\n___CODEBLOCK_${codeBlocks.length}_PLACEHOLDER___\n`;
      codeBlocks.push({
        language: language || 'text',
        code: this.escapeHtml(code.trim())
      });
      return placeholder;
    });

    // Handle tables
    html = html.replace(this.blockPatterns.table, (match, header, rows) => {
      return this.parseTable(header, rows);
    });

    // Handle headers
    html = html.replace(this.blockPatterns.header, (match, hashes, text) => {
      const level = hashes.length;
      const id = this.generateId(text);
      return `<h${level} id="${id}">${this.parseInline(text)}</h${level}>`;
    });

    // Handle blockquotes
    html = html.replace(this.blockPatterns.blockquote, (match, text) => {
      return `<blockquote><p>${this.parseInline(text)}</p></blockquote>`;
    });

    // Handle horizontal rules
    html = html.replace(this.blockPatterns.horizontalRule, '<hr>');

    // Handle lists
    html = this.parseLists(html);

    // Handle paragraphs
    html = html.replace(this.blockPatterns.paragraph, (match, text) => {
      return `<p>${this.parseInline(text.trim())}</p>`;
    });

    // Restore code blocks with syntax highlighting
    codeBlocks.forEach((block, index) => {
      const placeholder = `\n___CODEBLOCK_${index}_PLACEHOLDER___\n`;
      const codeHtml = this.renderCodeBlock(block.language, block.code);
      html = html.replace(placeholder, codeHtml);
    });

    // Clean up extra newlines and return
    return html.replace(/\n\s*\n/g, '\n').trim();
  }

  /**
   * Parse inline markdown elements
   * @param {string} text - The text to parse
   * @returns {string} - The resulting HTML
   */
  parseInline(text) {
    if (!text) return '';

    let result = text;

    // Handle inline code first to protect it
    const inlineCodes = [];
    result = result.replace(this.inlinePatterns.inlineCode, (match, code) => {
      const placeholder = `__INLINE_CODE_${inlineCodes.length}__`;
      inlineCodes.push(this.escapeHtml(code));
      return placeholder;
    });

    // Handle images before links (since images use similar syntax)
    result = result.replace(this.inlinePatterns.image, (match, alt, src, title) => {
      const titleAttr = title ? ` title="${this.escapeHtml(title)}"` : '';
      return `<img src="${this.escapeHtml(src)}" alt="${this.escapeHtml(alt)}"${titleAttr}>`;
    });

    // Handle links
    result = result.replace(this.inlinePatterns.link, (match, text, url, title) => {
      const titleAttr = title ? ` title="${this.escapeHtml(title)}"` : '';
      const target = url.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${this.escapeHtml(url)}"${titleAttr}${target}>${this.parseInline(text)}</a>`;
    });

    // Handle autolinks
    result = result.replace(this.inlinePatterns.autolink, (match, url) => {
      const displayUrl = url.replace(/^mailto:/, '');
      const target = url.startsWith('http') ? ' target="_blank" rel="noopener"' : '';
      return `<a href="${url}"${target}>${displayUrl}</a>`;
    });

    // Handle bold text
    result = result.replace(this.inlinePatterns.bold, '<strong>$2</strong>');

    // Handle italic text
    result = result.replace(this.inlinePatterns.italic, '<em>$2</em>');

    // Handle strikethrough
    result = result.replace(this.inlinePatterns.strikethrough, '<del>$1</del>');

    // Handle line breaks
    result = result.replace(this.inlinePatterns.lineBreak, '<br>');

    // Restore inline code
    inlineCodes.forEach((code, index) => {
      const placeholder = `__INLINE_CODE_${index}__`;
      result = result.replace(placeholder, `<code>${code}</code>`);
    });

    return result;
  }

  /**
   * Parse lists (both ordered and unordered) with proper nesting support
   * @param {string} html - The HTML to parse
   * @returns {string} - The resulting HTML with lists
   */
  parseLists(html) {
    const lines = html.split('\n');
    const result = [];
    const listStack = []; // Stack to track nested lists
    let i = 0;

    while (i < lines.length) {
      const line = lines[i];
      const unorderedMatch = line.match(/^(\s*)[-*+]\s+(.+)$/);
      const orderedMatch = line.match(/^(\s*)(\d+)\.\s+(.+)$/);

      if (unorderedMatch || orderedMatch) {
        const match = unorderedMatch || orderedMatch;
        const indent = match[1].length;
        const content = unorderedMatch ? match[2] : match[3];
        const type = unorderedMatch ? 'ul' : 'ol';

        // Find the correct nesting level
        while (listStack.length > 0 && listStack[listStack.length - 1].indent >= indent) {
          const closingList = listStack.pop();
          result.push(`</${closingList.type}>`);
        }

        // Check if we need to start a new list or add to existing one
        if (listStack.length === 0 || listStack[listStack.length - 1].indent < indent) {
          result.push(`<${type}>`);
          listStack.push({ type, indent });
        }

        result.push(`<li>${this.parseInline(content)}</li>`);
      } else {
        // Close all open lists when we encounter a non-list line
        while (listStack.length > 0) {
          const closingList = listStack.pop();
          result.push(`</${closingList.type}>`);
        }
        
        // Only add non-empty lines
        if (line.trim()) {
          result.push(line);
        }
      }
      i++;
    }

    // Close any remaining open lists
    while (listStack.length > 0) {
      const closingList = listStack.pop();
      result.push(`</${closingList.type}>`);
    }

    return result.join('\n');
  }

  /**
   * Parse table markdown
   * @param {string} header - The header row
   * @param {string} rows - The data rows
   * @returns {string} - The resulting HTML table
   */
  parseTable(header, rows) {
    const headerCells = header.split('|').map(cell => cell.trim()).filter(cell => cell);
    const headerHtml = headerCells.map(cell => `<th>${this.parseInline(cell)}</th>`).join('');

    const rowsHtml = rows.split('\n')
      .filter(row => row.trim())
      .map(row => {
        const cells = row.split('|').map(cell => cell.trim()).filter(cell => cell);
        const cellsHtml = cells.map(cell => `<td>${this.parseInline(cell)}</td>`).join('');
        return `<tr>${cellsHtml}</tr>`;
      })
      .join('');

    return `<table class="table"><thead><tr>${headerHtml}</tr></thead><tbody>${rowsHtml}</tbody></table>`;
  }

  /**
   * Render a code block with syntax highlighting preparation
   * @param {string} language - The programming language
   * @param {string} code - The code content
   * @returns {string} - The resulting HTML
   */
  renderCodeBlock(language, code) {
    const langClass = language ? ` language-${language}` : '';
    const langLabel = language || 'text';
    
    return `<div class="code-block">
      <div class="code-block-header">
        <span class="code-language">${langLabel}</span>
        <button class="code-copy-btn" onclick="copyCodeToClipboard(this)" title="Copy code">
          <i class="fas fa-copy"></i>
        </button>
      </div>
      <pre class="line-numbers"><code class="language-${language || 'text'}">${code}</code></pre>
    </div>`;
  }

  /**
   * Generate an ID for headers (for anchor links)
   * @param {string} text - The header text
   * @returns {string} - The generated ID
   */
  generateId(text) {
    return text
      .toLowerCase()
      .replace(/[^\w\s-]/g, '')
      .replace(/\s+/g, '-')
      .replace(/-+/g, '-')
      .replace(/^-|-$/g, '');
  }

  /**
   * Escape HTML special characters
   * @param {string} text - The text to escape
   * @returns {string} - The escaped text
   */
  escapeHtml(text) {
    const div = document.createElement('div');
    div.textContent = text;
    return div.innerHTML;
  }

  /**
   * Get word count from markdown text
   * @param {string} markdown - The markdown text
   * @returns {number} - The word count
   */
  getWordCount(markdown) {
    if (!markdown) return 0;
    
    // Remove markdown syntax and count words
    const plainText = markdown
      .replace(/```[\s\S]*?```/g, '') // Remove code blocks
      .replace(/`[^`]+`/g, '') // Remove inline code
      .replace(/!\[([^\]]*)\]\([^)]+\)/g, '$1') // Replace images with alt text
      .replace(/\[([^\]]+)\]\([^)]+\)/g, '$1') // Replace links with text
      .replace(/[#*_~`>|-]/g, '') // Remove markdown syntax
      .replace(/\s+/g, ' ') // Normalize whitespace
      .trim();
    
    return plainText ? plainText.split(' ').length : 0;
  }

  /**
   * Get character count from markdown text
   * @param {string} markdown - The markdown text
   * @returns {number} - The character count
   */
  getCharacterCount(markdown) {
    return markdown ? markdown.length : 0;
  }

  /**
   * Get reading time estimate
   * @param {string} markdown - The markdown text
   * @returns {number} - Estimated reading time in minutes
   */
  getReadingTime(markdown) {
    const wordCount = this.getWordCount(markdown);
    const wordsPerMinute = 200; // Average reading speed
    return Math.ceil(wordCount / wordsPerMinute);
  }

  /**
   * Extract table of contents from markdown
   * @param {string} markdown - The markdown text
   * @returns {Array} - Array of header objects with level, text, and id
   */
  getTableOfContents(markdown) {
    const headers = [];
    const headerMatches = markdown.matchAll(this.blockPatterns.header);
    
    for (const match of headerMatches) {
      const level = match[1].length;
      const text = match[2].trim();
      const id = this.generateId(text);
      
      headers.push({
        level,
        text,
        id,
        anchor: `#${id}`
      });
    }
    
    return headers;
  }
}

// Global function for copying code to clipboard
window.copyCodeToClipboard = function(button) {
  const codeBlock = button.closest('.code-block');
  const code = codeBlock.querySelector('code');
  
  if (navigator.clipboard) {
    navigator.clipboard.writeText(code.textContent).then(() => {
      button.classList.add('copied');
      setTimeout(() => {
        button.classList.remove('copied');
      }, 2000);
    });
  } else {
    // Fallback for older browsers
    const textArea = document.createElement('textarea');
    textArea.value = code.textContent;
    document.body.appendChild(textArea);
    textArea.select();
    document.execCommand('copy');
    document.body.removeChild(textArea);
    
    button.classList.add('copied');
    setTimeout(() => {
      button.classList.remove('copied');
    }, 2000);
  }
};

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = MarkdownParser;
}
/**
 * Image Handler - Manages image upload, drag-and-drop, and insertion
 */
class ImageHandler {
  constructor(editor, fileManager) {
    this.editor = editor;
    this.fileManager = fileManager;
    this.maxFileSize = 10 * 1024 * 1024; // 10MB
    this.allowedTypes = ['image/jpeg', 'image/jpg', 'image/png', 'image/gif', 'image/webp', 'image/svg+xml'];
    this.uploadedImages = new Map(); // Store uploaded images
    
    this.setupEventListeners();
    this.setupModals();
  }

  /**
   * Set up event listeners for image functionality
   */
  setupEventListeners() {
    // Image modal events
    this.setupImageModal();
    
    // Drag and drop for images
    this.setupImageDragDrop();
    
    // Paste handling for images
    this.setupPasteHandling();
  }

  /**
   * Set up image modal functionality
   */
  setupImageModal() {
    const modal = document.getElementById('image-modal');
    const urlTab = document.getElementById('url-tab');
    const uploadTab = document.getElementById('upload-tab');
    const tabBtns = modal.querySelectorAll('.tab-btn');
    const insertBtn = document.getElementById('image-insert');
    const cancelBtn = document.getElementById('image-cancel');
    const closeBtn = modal.querySelector('.modal-close');

    // Tab switching
    tabBtns.forEach(btn => {
      btn.addEventListener('click', () => {
        const targetTab = btn.dataset.tab;
        this.switchImageTab(targetTab);
      });
    });

    // Insert button
    insertBtn.addEventListener('click', () => {
      this.insertImageFromModal();
    });

    // Cancel button
    cancelBtn.addEventListener('click', () => {
      this.closeImageModal();
    });

    // Close button
    closeBtn.addEventListener('click', () => {
      this.closeImageModal();
    });

    // Close on overlay click
    modal.addEventListener('click', (e) => {
      if (e.target === modal) {
        this.closeImageModal();
      }
    });

    // File upload area
    this.setupFileUploadArea();
  }

  /**
   * Set up file upload area
   */
  setupFileUploadArea() {
    const uploadArea = document.querySelector('.file-upload-area');
    const fileInput = document.getElementById('image-file');

    if (!uploadArea || !fileInput) return;

    // Click to upload
    uploadArea.addEventListener('click', () => {
      fileInput.click();
    });

    // File input change
    fileInput.addEventListener('change', (e) => {
      const file = e.target.files[0];
      if (file) {
        this.handleImageFile(file);
      }
    });

    // Drag and drop on upload area
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      uploadArea.addEventListener(eventName, this.preventDefaults, false);
    });

    ['dragenter', 'dragover'].forEach(eventName => {
      uploadArea.addEventListener(eventName, () => {
        uploadArea.classList.add('drag-over');
      }, false);
    });

    ['dragleave', 'drop'].forEach(eventName => {
      uploadArea.addEventListener(eventName, () => {
        uploadArea.classList.remove('drag-over');
      }, false);
    });

    uploadArea.addEventListener('drop', (e) => {
      const files = e.dataTransfer.files;
      if (files.length > 0) {
        const file = files[0];
        if (this.isValidImageFile(file)) {
          this.handleImageFile(file);
        } else {
          this.showError('Invalid image file type or size');
        }
      }
    }, false);
  }

  /**
   * Set up image drag and drop for the editor
   */
  setupImageDragDrop() {
    const editorPanel = document.querySelector('.editor-panel');
    const dropOverlay = document.getElementById('drop-overlay');

    if (!editorPanel || !dropOverlay) return;

    // Prevent default drag behaviors
    ['dragenter', 'dragover', 'dragleave', 'drop'].forEach(eventName => {
      editorPanel.addEventListener(eventName, this.preventDefaults, false);
    });

    // Handle drag events
    editorPanel.addEventListener('dragenter', (e) => {
      if (this.hasImageFiles(e.dataTransfer)) {
        dropOverlay.classList.add('active');
      }
    });

    editorPanel.addEventListener('dragover', (e) => {
      if (this.hasImageFiles(e.dataTransfer)) {
        dropOverlay.classList.add('active');
      }
    });

    editorPanel.addEventListener('dragleave', (e) => {
      // Only hide if leaving the editor panel completely
      if (!editorPanel.contains(e.relatedTarget)) {
        dropOverlay.classList.remove('active');
      }
    });

    editorPanel.addEventListener('drop', async (e) => {
      dropOverlay.classList.remove('active');
      
      const files = Array.from(e.dataTransfer.files);
      const imageFiles = files.filter(file => this.isValidImageFile(file));
      
      if (imageFiles.length > 0) {
        // Insert images at cursor position
        for (const file of imageFiles) {
          await this.insertImageFromFile(file);
        }
      }
    });
  }

  /**
   * Set up paste handling for images
   */
  setupPasteHandling() {
    this.editor.editor.addEventListener('paste', async (e) => {
      const items = Array.from(e.clipboardData.items);
      const imageItems = items.filter(item => item.type.startsWith('image/'));
      
      if (imageItems.length > 0) {
        e.preventDefault();
        
        for (const item of imageItems) {
          const file = item.getAsFile();
          if (file && this.isValidImageFile(file)) {
            await this.insertImageFromFile(file);
          }
        }
      }
    });
  }

  /**
   * Switch image modal tab
   * @param {string} tabName - Tab name (url or upload)
   */
  switchImageTab(tabName) {
    const modal = document.getElementById('image-modal');
    const tabBtns = modal.querySelectorAll('.tab-btn');
    const tabContents = modal.querySelectorAll('.tab-content');

    // Update tab buttons
    tabBtns.forEach(btn => {
      btn.classList.toggle('active', btn.dataset.tab === tabName);
    });

    // Update tab contents
    tabContents.forEach(content => {
      content.classList.toggle('active', content.id === `${tabName}-tab`);
    });
  }

  /**
   * Insert image from modal
   */
  async insertImageFromModal() {
    const modal = document.getElementById('image-modal');
    const activeTab = modal.querySelector('.tab-content.active');
    
    if (activeTab.id === 'url-tab') {
      await this.insertImageFromUrl();
    } else if (activeTab.id === 'upload-tab') {
      await this.insertImageFromUpload();
    }
  }

  /**
   * Insert image from URL tab
   */
  async insertImageFromUrl() {
    const urlInput = document.getElementById('image-url');
    const altInput = document.getElementById('image-alt');
    
    const url = urlInput.value.trim();
    const alt = altInput.value.trim() || 'Image';
    
    if (!url) {
      this.showError('Please enter an image URL');
      return;
    }

    // Validate URL
    if (!this.isValidUrl(url)) {
      this.showError('Please enter a valid URL');
      return;
    }

    // Insert markdown
    const markdown = `![${alt}](${url})`;
    this.editor.insertText(markdown);
    
    this.closeImageModal();
    this.showSuccess('Image inserted successfully');
  }

  /**
   * Insert image from upload tab
   */
  async insertImageFromUpload() {
    const fileInput = document.getElementById('image-file');
    const altInput = document.getElementById('image-alt-upload');
    
    const file = fileInput.files[0];
    const alt = altInput.value.trim() || file?.name.replace(/\.[^/.]+$/, '') || 'Image';
    
    if (!file) {
      this.showError('Please select an image file');
      return;
    }

    await this.insertImageFromFile(file, alt);
    this.closeImageModal();
  }

  /**
   * Insert image from file
   * @param {File} file - Image file
   * @param {string} alt - Alt text
   */
  async insertImageFromFile(file, alt) {
    if (!this.isValidImageFile(file)) {
      this.showError('Invalid image file');
      return;
    }

    try {
      // Show loading indicator
      this.showLoading('Processing image...');
      
      // Convert to base64 or upload to server
      const imageData = await this.processImageFile(file);
      const altText = alt || file.name.replace(/\.[^/.]+$/, '');
      
      // Insert markdown
      const markdown = `![${altText}](${imageData.url})`;
      this.editor.insertText(markdown);
      
      // Store image reference
      this.uploadedImages.set(imageData.url, {
        file: file,
        data: imageData,
        alt: altText,
        insertedAt: new Date()
      });
      
      this.hideLoading();
      this.showSuccess('Image inserted successfully');
      
    } catch (error) {
      console.error('Error processing image:', error);
      this.hideLoading();
      this.showError('Failed to process image');
    }
  }

  /**
   * Process image file (convert to base64 or upload)
   * @param {File} file - Image file
   * @returns {Promise<Object>} - Image data with URL
   */
  async processImageFile(file) {
    // For this implementation, we'll use base64 encoding
    // In a real application, you might upload to a server instead
    
    const base64 = await this.fileToBase64(file);
    
    return {
      url: base64,
      type: 'base64',
      size: file.size,
      originalName: file.name
    };
  }

  /**
   * Convert file to base64
   * @param {File} file - File to convert
   * @returns {Promise<string>} - Base64 data URL
   */
  fileToBase64(file) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      
      reader.onload = () => {
        resolve(reader.result);
      };
      
      reader.onerror = () => {
        reject(new Error('Failed to read file'));
      };
      
      reader.readAsDataURL(file);
    });
  }

  /**
   * Handle image file selection
   * @param {File} file - Selected file
   */
  async handleImageFile(file) {
    const uploadArea = document.querySelector('.file-upload-area');
    const placeholder = uploadArea.querySelector('.upload-placeholder');
    
    if (!this.isValidImageFile(file)) {
      this.showError('Invalid image file type or size');
      return;
    }

    try {
      // Show preview
      const preview = await this.createImagePreview(file);
      placeholder.innerHTML = '';
      placeholder.appendChild(preview);
      
      // Auto-fill alt text
      const altInput = document.getElementById('image-alt-upload');
      if (altInput && !altInput.value) {
        altInput.value = file.name.replace(/\.[^/.]+$/, '');
      }
      
    } catch (error) {
      console.error('Error handling image file:', error);
      this.showError('Failed to process image file');
    }
  }

  /**
   * Create image preview element
   * @param {File} file - Image file
   * @returns {Promise<HTMLElement>} - Preview element
   */
  async createImagePreview(file) {
    const base64 = await this.fileToBase64(file);
    
    const container = document.createElement('div');
    container.className = 'image-preview';
    container.style.cssText = `
      text-align: center;
      padding: 1rem;
    `;
    
    const img = document.createElement('img');
    img.src = base64;
    img.style.cssText = `
      max-width: 200px;
      max-height: 150px;
      border-radius: 0.25rem;
      box-shadow: 0 2px 8px rgba(0,0,0,0.1);
    `;
    
    const info = document.createElement('div');
    info.style.cssText = `
      margin-top: 0.5rem;
      font-size: 0.75rem;
      color: var(--text-muted);
    `;
    info.textContent = `${file.name} (${this.formatFileSize(file.size)})`;
    
    const changeBtn = document.createElement('button');
    changeBtn.textContent = 'Change';
    changeBtn.className = 'btn btn-secondary';
    changeBtn.style.cssText = `
      margin-top: 0.5rem;
      font-size: 0.75rem;
      padding: 0.25rem 0.5rem;
    `;
    changeBtn.addEventListener('click', () => {
      document.getElementById('image-file').click();
    });
    
    container.appendChild(img);
    container.appendChild(info);
    container.appendChild(changeBtn);
    
    return container;
  }

  /**
   * Close image modal
   */
  closeImageModal() {
    const modal = document.getElementById('image-modal');
    modal.classList.remove('active');
    
    // Reset form
    this.resetImageModal();
  }

  /**
   * Reset image modal form
   */
  resetImageModal() {
    // Reset inputs
    document.getElementById('image-url').value = '';
    document.getElementById('image-alt').value = '';
    document.getElementById('image-alt-upload').value = '';
    document.getElementById('image-file').value = '';
    
    // Reset upload area
    const uploadArea = document.querySelector('.file-upload-area');
    const placeholder = uploadArea.querySelector('.upload-placeholder');
    placeholder.innerHTML = `
      <i class="fas fa-cloud-upload-alt"></i>
      <p>Click to upload or drag & drop</p>
      <small>Supports: JPG, PNG, GIF, WebP</small>
    `;
    
    // Reset to URL tab
    this.switchImageTab('url');
  }

  /**
   * Check if file is a valid image
   * @param {File} file - File to check
   * @returns {boolean} - True if valid
   */
  isValidImageFile(file) {
    if (!file) return false;
    
    // Check file type
    if (!this.allowedTypes.includes(file.type)) {
      return false;
    }
    
    // Check file size
    if (file.size > this.maxFileSize) {
      return false;
    }
    
    return true;
  }

  /**
   * Check if URL is valid
   * @param {string} url - URL to check
   * @returns {boolean} - True if valid
   */
  isValidUrl(url) {
    try {
      new URL(url);
      return true;
    } catch {
      return false;
    }
  }

  /**
   * Check if dataTransfer has image files
   * @param {DataTransfer} dataTransfer - DataTransfer object
   * @returns {boolean} - True if has image files
   */
  hasImageFiles(dataTransfer) {
    if (!dataTransfer || !dataTransfer.types) return false;
    
    return dataTransfer.types.includes('Files') && 
           Array.from(dataTransfer.files || []).some(file => 
             file.type.startsWith('image/')
           );
  }

  /**
   * Format file size
   * @param {number} bytes - File size in bytes
   * @returns {string} - Formatted size
   */
  formatFileSize(bytes) {
    if (bytes === 0) return '0 Bytes';
    
    const k = 1024;
    const sizes = ['Bytes', 'KB', 'MB', 'GB'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }

  /**
   * Prevent default event behavior
   * @param {Event} e - Event object
   */
  preventDefaults(e) {
    e.preventDefault();
    e.stopPropagation();
  }

  /**
   * Show loading indicator
   * @param {string} message - Loading message
   */
  showLoading(message) {
    // Could implement a loading overlay
    console.log('Loading:', message);
  }

  /**
   * Hide loading indicator
   */
  hideLoading() {
    // Hide loading overlay
    console.log('Loading complete');
  }

  /**
   * Show success message
   * @param {string} message - Success message
   */
  showSuccess(message) {
    if (this.fileManager && this.fileManager.showNotification) {
      this.fileManager.showNotification(message, 'success');
    } else {
      console.log('Success:', message);
    }
  }

  /**
   * Show error message
   * @param {string} message - Error message
   */
  showError(message) {
    if (this.fileManager && this.fileManager.showNotification) {
      this.fileManager.showNotification(message, 'error');
    } else {
      console.error('Error:', message);
    }
  }

  /**
   * Setup modal functionality
   */
  setupModals() {
    // Close modals on Escape key
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape') {
        const activeModal = document.querySelector('.modal.active');
        if (activeModal && activeModal.id === 'image-modal') {
          this.closeImageModal();
        }
      }
    });
  }

  /**
   * Get uploaded images list
   * @returns {Array} - List of uploaded images
   */
  getUploadedImages() {
    return Array.from(this.uploadedImages.values());
  }

  /**
   * Clear uploaded images cache
   */
  clearUploadedImages() {
    this.uploadedImages.clear();
  }

  /**
   * Optimize image before insertion
   * @param {File} file - Image file
   * @returns {Promise<File>} - Optimized file
   */
  async optimizeImage(file) {
    // Basic optimization - could be enhanced with canvas resizing
    if (file.size > 1024 * 1024 && file.type !== 'image/svg+xml') {
      // For files larger than 1MB, could implement compression
      console.log('Large image detected, consider implementing compression');
    }
    
    return file;
  }
}

// Export for use in other modules
if (typeof module !== 'undefined' && module.exports) {
  module.exports = ImageHandler;
}
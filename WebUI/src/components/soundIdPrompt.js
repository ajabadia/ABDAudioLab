/**
 * SoundID-style Prompt Modal with text input field.
 */
import { buildSoundIdPromptHtml } from './soundIdModalTemplates.js';

/**
 * Show a SoundID-style Prompt Modal with text input field
 * @param {Object} options
 * @param {string} options.title - Dialog heading
 * @param {string} options.message - Explanation or prompt instructions
 * @param {string} [options.defaultValue=''] - Pre-filled input value
 * @param {string} [options.placeholder=''] - Input placeholder
 * @param {string} [options.confirmText='Save'] - Confirm button label
 * @param {string} [options.cancelText='Cancel'] - Cancel button label
 * @param {'info'|'warning'|'success'} [options.type='info'] - Category/Icon
 * @returns {Promise<string|null>} Resolves with the trimmed string or null if cancelled
 */
export function showSoundIdPrompt(options = {}) {
  const {
    title = 'Enter Name',
    message = '',
    defaultValue = '',
    placeholder = 'Enter name...',
    confirmText = 'Save',
    cancelText = 'Cancel',
    type = 'info'
  } = options;

  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'soundid-modal-overlay';
    overlay.innerHTML = buildSoundIdPromptHtml({
      type,
      title,
      message,
      defaultValue,
      placeholder,
      cancelText,
      confirmText
    });

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));

    const input = overlay.querySelector('#soundidPromptInput');
    const confirmBtn = overlay.querySelector('#soundidConfirmBtn');
    const cancelBtn = overlay.querySelector('#soundidCancelBtn');

    if (input) {
      setTimeout(() => {
        input.focus();
        input.select();
      }, 70);
    }

    let isClosed = false;
    function close(result) {
      if (isClosed) return;
      isClosed = true;
      document.removeEventListener('keydown', handleKeydown);
      overlay.classList.remove('active');
      setTimeout(() => {
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
        resolve(result);
      }, 200);
    }

    function handleKeydown(e) {
      if (e.key === 'Escape') {
        e.preventDefault();
        close(null);
      } else if (e.key === 'Enter') {
        e.preventDefault();
        const val = input ? input.value.trim() : '';
        close(val || defaultValue || null);
      }
    }

    document.addEventListener('keydown', handleKeydown);
    if (confirmBtn) {
      confirmBtn.addEventListener('click', () => {
        const val = input ? input.value.trim() : '';
        close(val || defaultValue || null);
      });
    }
    if (cancelBtn) {
      cancelBtn.addEventListener('click', () => close(null));
    }
  });
}

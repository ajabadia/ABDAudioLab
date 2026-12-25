/**
 * SoundID Reference Style Modal Dialog System for ABDAudioLab
 *
 * Provides publication-grade, accessible, and beautifully styled alert & confirmation
 * dialogs matching the SoundID Reference metrological aesthetic.
 *
 * Zero emojis, clean typography, rounded surfaces, smooth cubic-bezier transitions,
 * and high-contrast pill actions for both light and dark themes.
 */

import { buildSoundIdModalHtml, formatMessage } from './soundIdModalTemplates.js';
import { showSoundIdPrompt } from './soundIdPrompt.js';

export { showSoundIdPrompt };

/**
 * Universal Dialog Prompter
 * @param {Object} options
 * @param {string} options.title - Dialog heading
 * @param {string} options.message - Body text or explanation
 * @param {'warning'|'error'|'success'|'info'} [options.type='warning'] - Category/Icon
 * @param {string} [options.confirmText='Got it'] - Primary action label
 * @param {string} [options.cancelText] - Optional cancel button label
 * @param {string} [options.secondaryText] - Optional bottom-left action/link
 * @param {Function|string} [options.onSecondary] - Action or URL for secondary link
 * @param {boolean} [options.isConfirm=false] - If true, resolves boolean
 * @param {boolean} [options.danger=false] - Dangerous action styling
 * @returns {Promise<boolean>}
 */
export function showSoundIdModal(options = {}) {
  const {
    title = 'Notice',
    message = '',
    html = null,
    size = 'medium',
    type = 'warning',
    confirmText = options.isConfirm ? 'Confirm' : 'Got it',
    cancelText = options.isConfirm ? 'Cancel' : null,
    secondaryText = null,
    onSecondary = null,
    danger = false
  } = options;

  return new Promise((resolve) => {
    const overlay = document.createElement('div');
    overlay.className = 'soundid-modal-overlay';

    const sizeClass = size === 'large' ? 'modal-large' : (size === 'xl' ? 'modal-xl' : '');
    const bodyContent = html ? html : formatMessage(message);

    overlay.innerHTML = buildSoundIdModalHtml({
      type,
      sizeClass,
      title,
      bodyContent,
      secondaryText,
      cancelText,
      confirmText,
      danger
    });

    document.body.appendChild(overlay);
    requestAnimationFrame(() => overlay.classList.add('active'));

    const confirmBtn = overlay.querySelector('#soundidConfirmBtn');
    const cancelBtn = overlay.querySelector('#soundidCancelBtn');
    const secondaryBtn = overlay.querySelector('#soundidSecondaryBtn');

    if (confirmBtn) setTimeout(() => confirmBtn.focus(), 60);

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
        close(false);
      } else if (e.key === 'Enter' && !e.shiftKey) {
        if (document.activeElement !== cancelBtn && document.activeElement !== secondaryBtn) {
          e.preventDefault();
          close(true);
        }
      }
    }

    document.addEventListener('keydown', handleKeydown);
    if (confirmBtn) confirmBtn.addEventListener('click', () => close(true));
    if (cancelBtn) cancelBtn.addEventListener('click', () => close(false));

    if (secondaryBtn) {
      secondaryBtn.addEventListener('click', () => {
        if (typeof onSecondary === 'function') {
          onSecondary();
        } else if (typeof onSecondary === 'string' && onSecondary.startsWith('http')) {
          window.open(onSecondary, '_blank');
        }
      });
    }

    overlay.addEventListener('click', (e) => {
      if (e.target === overlay) close(false);
    });
  });
}

/**
 * Show a SoundID-style Informational/Warning/Error Alert Modal
 */
export function showModalAlert(messageOrOpts, title = 'Notice', type = 'warning') {
  if (typeof messageOrOpts === 'object' && messageOrOpts !== null) {
    return showSoundIdModal({ ...messageOrOpts, isConfirm: false });
  }
  return showSoundIdModal({
    title,
    message: String(messageOrOpts || ''),
    type,
    isConfirm: false
  });
}

/**
 * Show a SoundID-style Confirmation Modal (Accept / Cancel)
 */
export function showModalConfirm(messageOrOpts, title = 'Confirmation', type = 'warning') {
  if (typeof messageOrOpts === 'object' && messageOrOpts !== null) {
    return showSoundIdModal({ ...messageOrOpts, isConfirm: true });
  }
  return showSoundIdModal({
    title,
    message: String(messageOrOpts || ''),
    type,
    isConfirm: true
  });
}

/**
 * Monkey-patches window.alert and window.confirm to gracefully route through SoundID modals
 */
export function patchBrowserDialogs() {
  if (typeof window === 'undefined') return;
  window.alert = (message) => showModalAlert(message, 'System Notice', 'warning');
  window._originalConfirm = window.confirm;
}

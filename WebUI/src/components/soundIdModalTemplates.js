/**
 * Templates & sanitization helpers for SoundIdModal & SoundIdPrompt.
 */

export const SOUNDID_ICONS = {
  warning: `
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-warning)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="10"></circle>
      <line x1="12" y1="8" x2="12" y2="12"></line>
      <line x1="12" y1="16" x2="12.01" y2="16"></line>
    </svg>
  `,
  error: `
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-danger)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="10"></circle>
      <line x1="12" y1="8" x2="12" y2="12"></line>
      <line x1="12" y1="16" x2="12.01" y2="16"></line>
    </svg>
  `,
  success: `
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="10"></circle>
      <polyline points="16 9 10 15 7 12"></polyline>
    </svg>
  `,
  info: `
    <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="var(--color-info)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
      <circle cx="12" cy="12" r="10"></circle>
      <line x1="12" y1="16" x2="12" y2="12"></line>
      <line x1="12" y1="8" x2="12.01" y2="8"></line>
    </svg>
  `
};

export function escapeHtml(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

export function formatMessage(msg) {
  if (!msg) return '';
  return escapeHtml(msg).replace(/\n/g, '<br/>');
}

export function buildSoundIdModalHtml({
  type,
  sizeClass,
  title,
  bodyContent,
  secondaryText,
  cancelText,
  confirmText,
  danger
}) {
  const iconSvg = SOUNDID_ICONS[type] || SOUNDID_ICONS.warning;
  return `
    <div class="soundid-modal-card ${sizeClass}" role="dialog" aria-modal="true" aria-labelledby="soundidModalTitle" aria-describedby="soundidModalDesc">
      <div class="soundid-modal-icon-wrap soundid-icon-${type}">
        ${iconSvg}
      </div>
      <div class="soundid-modal-title" id="soundidModalTitle">${escapeHtml(title)}</div>
      <div class="soundid-modal-body" id="soundidModalDesc">${bodyContent}</div>
      <div class="soundid-modal-footer">
        <div class="soundid-modal-footer-left">
          ${secondaryText ? `
            <button type="button" class="soundid-modal-secondary-link" id="soundidSecondaryBtn">
              ${escapeHtml(secondaryText)}
            </button>
          ` : ''}
        </div>
        <div class="soundid-modal-footer-right">
          ${cancelText ? `
            <button type="button" class="soundid-modal-cancel-btn" id="soundidCancelBtn">
              ${escapeHtml(cancelText)}
            </button>
          ` : ''}
          <button type="button" class="soundid-modal-primary-btn ${danger ? 'danger-action' : ''}" id="soundidConfirmBtn">
            ${escapeHtml(confirmText)}
          </button>
        </div>
      </div>
    </div>
  `;
}

export function buildSoundIdPromptHtml({
  type,
  title,
  message,
  defaultValue,
  placeholder,
  cancelText,
  confirmText
}) {
  const iconSvg = SOUNDID_ICONS[type] || SOUNDID_ICONS.info;
  return `
    <div class="soundid-modal-card" role="dialog" aria-modal="true" aria-labelledby="soundidModalTitle">
      <div class="soundid-modal-icon-wrap soundid-icon-${type}">
        ${iconSvg}
      </div>
      <div class="soundid-modal-title" id="soundidModalTitle">${escapeHtml(title)}</div>
      <div class="soundid-modal-body">${formatMessage(message)}</div>
      <div style="width:100%; margin-top:14px;">
        <input type="text" id="soundidPromptInput" class="soundid-modal-input" value="${escapeHtml(defaultValue)}" placeholder="${escapeHtml(placeholder)}" spellcheck="false" autocomplete="off" />
      </div>
      <div class="soundid-modal-footer" style="margin-top:20px;">
        <div class="soundid-modal-footer-left"></div>
        <div class="soundid-modal-footer-right">
          <button type="button" class="soundid-modal-cancel-btn" id="soundidCancelBtn">
            ${escapeHtml(cancelText)}
          </button>
          <button type="button" class="soundid-modal-primary-btn" id="soundidConfirmBtn">
            ${escapeHtml(confirmText)}
          </button>
        </div>
      </div>
    </div>
  `;
}

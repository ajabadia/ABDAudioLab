/**
 * Composes full HTML for UniversalABComparatorModal.
 */

import { t } from '../../locales/i18nHelper.js';
import { buildDeckHtml } from './abModalTemplateDecks.js';
import { buildStimulusAndAuditionHtml, buildMetricsAndVisHtml } from './abModalTemplateSections.js';
import {
  buildForensicAndProbesHtml,
  buildParityGateAndFooterHtml,
  buildModalFooterHtml
} from './abModalTemplateProbes.js';

export function buildAbModalHtml() {
  return `
    <div class="ab-comparator-modal" role="dialog" aria-modal="true" aria-labelledby="abModalTitle">
      <div class="ab-modal-header">
        <div class="ab-modal-title-wrap">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent, #22c55e)" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <polyline points="16 3 21 3 21 8"></polyline>
            <line x1="4" y1="20" x2="21" y2="3"></line>
            <polyline points="21 16 21 21 16 21"></polyline>
            <line x1="15" y1="15" x2="21" y2="21"></line>
            <line x1="4" y1="4" x2="9" y2="9"></line>
          </svg>
          <span id="abModalTitle" class="ab-modal-title">${t('audiolab.comparator.modalTitle', 'Universal A/B Diff & Null-Test Comparator')}</span>
          <span class="badge badge-accent badge-xs">${t('audiolab.comparator.sincBadge', 'Sub-Sample Sinc Alignment')}</span>
        </div>
        <button id="abModalCloseBtn" class="ab-modal-close-btn" title="Close Comparator (Esc)">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <line x1="18" y1="6" x2="6" y2="18"></line>
            <line x1="6" y1="6" x2="18" y2="18"></line>
          </svg>
        </button>
      </div>

      <div id="abAdvisorBar" class="ab-advisor-bar"></div>

      <div class="ab-modal-body">
        <div class="ab-decks-row">
          ${buildDeckHtml('a')}
          ${buildDeckHtml('b')}
        </div>
        ${buildStimulusAndAuditionHtml()}
        ${buildMetricsAndVisHtml()}
        ${buildForensicAndProbesHtml()}
        ${buildParityGateAndFooterHtml()}
      </div>

      ${buildModalFooterHtml()}
    </div>
  `;
}

import { getCompatiblePresetsForTarget } from '../stage3_data.js';
import { t } from '../../locales/i18nHelper.js';

export const ICONS = {
  edit: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle;"><path d="M17 3a2.828 2.828 0 1 1 4 4L7.5 20.5 2 22l1.5-5.5L17 3z"></path></svg>`,
  copy: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle;"><rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect><path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path></svg>`,
  trash: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle;"><polyline points="3 6 5 6 21 6"></polyline><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"></path></svg>`,
  eye: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle;"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"></path><circle cx="12" cy="12" r="3"></circle></svg>`,
  refresh: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle;"><polyline points="23 4 23 10 17 10"></polyline><polyline points="1 20 1 14 7 14"></polyline><path d="M3.51 9a9 9 0 0 1 14.85-3.36L23 10M1 14l4.64 4.36A9 9 0 0 0 20.49 15"></path></svg>`,
  synth: `<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:inline-block; vertical-align:middle; margin-right:4px;"><rect x="2" y="5" width="20" height="14" rx="2"></rect><line x1="6" y1="5" x2="6" y2="12"></line><line x1="10" y1="5" x2="10" y2="12"></line><line x1="14" y1="5" x2="14" y2="12"></line><line x1="18" y1="5" x2="18" y2="12"></line></svg>`,
  play: `<svg width="10" height="10" viewBox="0 0 24 24" fill="currentColor" style="display:inline-block; vertical-align:middle;"><polygon points="5 3 19 12 5 21 5 3"></polygon></svg>`,
  arrowUp: `▲`,
  arrowDown: `▼`
};

export function renderTabPill(activeTab, tabId, label) {
  const isActive = activeTab === tabId;
  return `
    <button type="button" data-tab-id="${tabId}" class="stage3-tab-pill ${isActive ? 'active' : ''}">
      ${label}
    </button>
  `;
}

export function renderObjectiveOptions(ctx, selectedVal) {
  const { factoryRecipe, targetInfo, compatibleCategories } = ctx;
  let html = '';
  if (factoryRecipe) {
    html += `
      <optgroup label="${t('audiolab.stage4Acquisition.classic.optgroupFactory', 'Factory Standard Recipe (Hardware Certified)')}">
        <option value="factory_target" ${selectedVal === 'factory_target' ? 'selected' : ''}>
          ${factoryRecipe.recipeName}
        </option>
      </optgroup>
    `;
  }

  const currentCompatible = getCompatiblePresetsForTarget(targetInfo);
  const userPresets = currentCompatible.filter(p => p.isUserRecipe || p.isUserPreset || p.category === 'UserRecipes');
  if (userPresets.length > 0) {
    html += `<optgroup label="${t('audiolab.stage4Acquisition.classic.optgroupUser', '★ User &amp; Workspace Recipes')}">`;
    userPresets.forEach(p => {
      html += `<option value="${p.typologyId}" ${selectedVal === p.typologyId ? 'selected' : ''}>★ ${p.displayName}</option>`;
    });
    html += `</optgroup>`;
  }

  compatibleCategories.forEach(cat => {
    const presets = currentCompatible.filter(p => !p.isUserRecipe && !p.isUserPreset && p.category !== 'UserRecipes' && p.category === cat.id);
    if (presets.length > 0) {
      html += `<optgroup label="${cat.label}">`;
      presets.forEach(p => {
        html += `<option value="${p.typologyId}" ${selectedVal === p.typologyId ? 'selected' : ''}>${p.displayName}</option>`;
      });
      html += `</optgroup>`;
    }
  });

  html += `
    <optgroup label="${t('audiolab.stage4Acquisition.classic.optgroupCustom', 'Custom Profile')}">
      <option value="custom_matrix" ${selectedVal === 'custom_matrix' ? 'selected' : ''}>${t('audiolab.stage4Acquisition.classic.optCustomMatrix', '+ Custom Parameter Matrix (Manual Knobs &amp; Sliders)...')}</option>
    </optgroup>
  `;
  return html;
}

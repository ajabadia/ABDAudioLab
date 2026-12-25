import { t } from '../../locales/i18nHelper.js';
import { FACTORY_BRANDS } from './hardwareCatalog.js';

export function renderFactoryModelsGrid(s1) {
  const brand = FACTORY_BRANDS.find(b => b.id === s1.selectedBrandId);
  if (!brand || !brand.models) return '';

  return `
    <div style="display:flex; flex-direction:column; gap:8px; flex:1; min-height:0;">
      <div style="display:flex; justify-content:space-between; align-items:center; flex-shrink:0;">
        <div style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.6px;">
          ${t('audiolab.stage1.step3SelectModel', '3. Selecciona Modelo {brand}').replace('{brand}', brand.name)}
        </div>
        <div class="view-mode-toggle-group">
          <button id="btnViewModelGrid" type="button" class="view-mode-btn ${s1.modelViewMode === 'grid' ? 'active' : ''}" title="Vista Rejilla (Grid View)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="7" height="7"></rect><rect x="14" y="3" width="7" height="7"></rect>
              <rect x="14" y="14" width="7" height="7"></rect><rect x="3" y="14" width="7" height="7"></rect>
            </svg>
          </button>
          <button id="btnViewModelList" type="button" class="view-mode-btn ${s1.modelViewMode === 'list' ? 'active' : ''}" title="Vista Lista (List View)">
            <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
              <line x1="8" y1="6" x2="21" y2="6"></line><line x1="8" y1="12" x2="21" y2="12"></line>
              <line x1="8" y1="18" x2="21" y2="18"></line><line x1="3" y1="6" x2="3.01" y2="6"></line>
              <line x1="3" y1="12" x2="3.01" y2="12"></line><line x1="3" y1="18" x2="3.01" y2="18"></line>
            </svg>
          </button>
        </div>
      </div>

      <div class="models-scroll-container">
        ${s1.modelViewMode === 'grid' ? `
          <div class="model-cards-grid">
            ${brand.models.map(m => `
              <div data-model-id="${m.id}" class="model-item-card">
                <div class="model-thumb-box">
                  <img src="${m.image}" alt="${m.name}" class="model-thumb-img" />
                </div>
                <div style="font-size:11.5px; font-weight:700; color:var(--color-text-main); line-height:1.25;">${m.name}</div>
                <div style="font-size:9.5px; color:var(--color-text-dim);">${m.deviceType || 'HARDWARE'}</div>
              </div>
            `).join('')}
          </div>
        ` : `
          <div class="model-list-view">
            ${brand.models.map(m => `
              <div data-model-id="${m.id}" class="model-list-item">
                <div class="model-list-thumb">
                  <img src="${m.image}" alt="${m.name}" class="model-list-img" />
                </div>
                <div class="model-list-info">
                  <div class="model-list-name">${m.name}</div>
                  <div class="model-list-meta">
                    <span>${m.category || 'Hardware Model'}</span>
                    ${m.protocol ? ` • <span>${m.protocol}</span>` : ''}
                  </div>
                </div>
                <div class="model-list-action">
                  <span class="model-list-badge">${m.deviceType || 'HARDWARE'}</span>
                  <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" class="model-list-arrow"><polyline points="9 18 15 12 9 6"></polyline></svg>
                </div>
              </div>
            `).join('')}
          </div>
        `}
      </div>
    </div>
  `;
}

import { MASTER_PRESETS, PRESET_CATEGORIES, STIMULUS_TYPES, DURATION_PRESETS } from '../stage3_data.js';
import { t } from '../../locales/i18nHelper.js';
import { getWizardArtImg, escapeHtml } from './paramsHelpers.js';

export function renderStep1Html(ctx) {
  const { config, targetInfo, showAllPresets, compatiblePresets, compatibleCategories } = ctx;
  const activePresets = showAllPresets ? MASTER_PRESETS : compatiblePresets;
  const activeCategories = showAllPresets ? PRESET_CATEGORIES : compatibleCategories;

  return `
    <div class="stage3-wizard-body">
      <div class="stage3-param-card">
        <div style="display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:10px;">
            <span class="badge badge-accent badge-square">1</span>
            <div>
              <span class="stage3-section-title">${t('audiolab.stage4Acquisition.wizard.section1Title', 'PRESET CONFIGURATIONS (QUICK SETUP)')}</span>
              <span class="stage3-section-sub">${showAllPresets ? t('audiolab.stage4Acquisition.wizard.section1SubAll', 'All Available Presets') : t('audiolab.stage4Acquisition.wizard.section1SubFiltered', 'Filtered for Target Hardware')}</span>
            </div>
          </div>
          <label style="font-size:11px; font-weight:600; color:var(--color-text-dim); display:flex; align-items:center; gap:6px; cursor:pointer;">
            <input type="checkbox" id="chkShowAllPresets" ${showAllPresets ? 'checked' : ''} style="cursor:pointer;" />
            ${t('audiolab.stage4Acquisition.wizard.chkShowAll', 'Show All Presets')}
          </label>
        </div>

        <div>
          <select id="selPresetQuick" class="abd-select form-control" style="width:100%; height:38px; min-height:38px; text-align:left; background:var(--color-panel-surface-elevated); color:var(--color-text-main); font-weight:600; font-size:12px; padding:6px 12px; border:1px solid var(--color-panel-border); border-radius:var(--radius-md, 6px); line-height:normal; box-sizing:border-box;">
            <optgroup label="${t('audiolab.stage4Acquisition.wizard.optBlankMatrix', '[BLANK] Blank Matrix (Start from Scratch - 0 Parameters)')}">
              <option value="blank_scratch" ${config.controls.length === 0 ? 'selected' : ''}>${t('audiolab.stage4Acquisition.wizard.optBlankMatrix', '[BLANK] Blank Matrix (Start from Scratch - 0 Parameters)')}</option>
            </optgroup>
            ${activeCategories.map(cat => {
              const presets = activePresets.filter(p => p.category === cat.id);
              if (presets.length === 0) return '';
              return `
                <optgroup label="${cat.label}">
                  ${presets.map(p => `<option value="${p.typologyId}" ${p.typologyId === config.typologyId ? 'selected' : ''}>[${p.badgeText}] ${p.displayName}</option>`).join('')}
                </optgroup>
              `;
            }).join('')}
          </select>
          ${activePresets.length === 0 ? `
            <div style="padding:10px 12px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); font-size:11.5px; color:var(--color-text-dim); line-height:1.4; margin-top:8px;">
              No certified presets registered for <strong>${escapeHtml(targetInfo ? (targetInfo.name || targetInfo.shortName) : 'this target')}</strong>. Blank profile selected — configure parameters in <strong>Step 3 (Matrix Resolution)</strong>.
            </div>
          ` : ''}
        </div>

        <div style="display:grid; grid-template-columns: 1fr 1fr; gap:16px; margin-top:4px;">
          <div>
            <label style="font-size:10px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:5px; text-transform:uppercase; letter-spacing:0.5px;">${t('audiolab.stage4Acquisition.wizard.testNameLabel', 'Test Name:')}</label>
            <input id="txtTestName" type="text" value="${escapeHtml(config.testName || 'Custom Hardware Test')}" style="width:100%; padding:8px 12px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); font-size:12px; font-weight:600; color:var(--color-text-main); box-sizing:border-box;" />
          </div>

          <div>
            <label style="font-size:10px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:5px; text-transform:uppercase; letter-spacing:0.5px;">${t('audiolab.stage4Acquisition.wizard.stimulusTypeLabel', 'Stimulus Type:')}</label>
            <select id="selStimulusType" style="width:100%; padding:8px 12px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); font-size:12px; font-weight:600; color:var(--color-text-main); box-sizing:border-box;">
              ${STIMULUS_TYPES.map(s => `<option value="${s.id}" ${s.id === config.stimulusType ? 'selected' : ''}>${s.label}</option>`).join('')}
            </select>
            <div id="lblStimulusDesc" style="font-size:10px; font-style:italic; color:var(--color-text-dim); margin-top:5px;">
              ${(STIMULUS_TYPES.find(s => s.id === config.stimulusType) || STIMULUS_TYPES[0]).desc}
            </div>
          </div>
        </div>
      </div>

      <div class="stage3-wizard-art-card">
        <img src="${getWizardArtImg(1)}" alt="Preset Typology &amp; Excitation" class="wizard-art-img-full" onerror="this.src='wizard/art1_white.webp'" />
        <div class="wizard-art-gradient-overlay"></div>
        <div class="wizard-art-content-bottom">
          <div class="wizard-art-title">${t('audiolab.stage4Acquisition.wizard.art1Title', 'Preset Typology &amp; Excitation')}</div>
          <div class="wizard-art-sub">${t('audiolab.stage4Acquisition.wizard.art1Sub', 'Calibrated stepped rotary sweep for high-SNR transfer function acquisition.')}</div>
        </div>
      </div>
    </div>
  `;
}

export function renderStep2Html(ctx) {
  const { config } = ctx;
  const isPresetMatch = DURATION_PRESETS.some(d => d.val !== 'custom' && Math.abs(d.val - config.burstDurationSec) < 0.01);
  const isCustom = !isPresetMatch;

  return `
    <div class="stage3-wizard-body">
      <div class="stage3-param-card">
        <div style="display:flex; align-items:center; gap:10px;">
          <span class="badge badge-accent badge-square">2</span>
          <div>
            <span class="stage3-section-title">${t('audiolab.stage4Acquisition.wizard.section2Title', 'SIGNAL BURST DURATION &amp; CAPTURE MODE')}</span>
            <span class="stage3-section-sub">${t('audiolab.stage4Acquisition.wizard.section2Sub', 'Excitation window duration and auto-tail threshold')}</span>
          </div>
        </div>

        <div style="display:grid; grid-template-columns: 1fr auto; gap:16px; align-items:flex-end;">
          <div>
            <label style="font-size:10px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:5px; text-transform:uppercase; letter-spacing:0.5px;">${t('audiolab.stage4Acquisition.wizard.durationProfileLabel', 'Excitation Profile:')}</label>
            <select id="selDurationPreset" style="width:100%; padding:8px 12px; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); font-size:12px; font-weight:600; color:var(--color-text-main); box-sizing:border-box;">
              ${DURATION_PRESETS.map(d => {
                const isSelected = d.val === 'custom' ? !isPresetMatch : (isPresetMatch && Math.abs(d.val - config.burstDurationSec) < 0.01);
                return `<option value="${d.val}" ${isSelected ? 'selected' : ''}>${d.label}</option>`;
              }).join('')}
            </select>
          </div>

          <div>
            <label style="font-size:10px; font-weight:700; color:var(--color-text-dim); display:block; margin-bottom:5px; text-transform:uppercase; letter-spacing:0.5px;">${t('audiolab.stage4Acquisition.wizard.customTimeLabel', 'Custom Time:')}</label>
            <div style="display:flex; align-items:center; gap:6px;">
              <input id="txtManualDuration" type="number" step="0.1" min="0.1" max="60.0" value="${config.burstDurationSec.toFixed(2)}" ${isCustom ? '' : 'disabled'} style="width:74px; padding:7px 8px; text-align:center; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); font-size:12px; font-weight:700; color:var(--color-text-main); font-family:var(--font-mono, monospace); ${isCustom ? '' : 'opacity:0.45; cursor:not-allowed;'}" />
              <span style="font-size:11px; font-weight:600; color:var(--color-text-dim);">sec</span>
            </div>
          </div>
        </div>

        <div style="display:flex; align-items:center; gap:10px; padding:12px 14px; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border-dim); border-radius:var(--radius-md); margin-top:8px;">
          <input type="checkbox" id="chkAdaptiveTail" ${config.captureMode === 'ADAPTIVE_ENVELOPE' ? 'checked' : ''} style="cursor:pointer;" />
          <label for="chkAdaptiveTail" style="font-size:11.5px; font-weight:600; color:var(--color-text-main); cursor:pointer;">
            ${t('audiolab.stage4Acquisition.wizard.chkAdaptiveTail', 'Adaptive Auto-Tail Silence Cutoff (for ADSR / Reverb)')} &mdash; <span style="font-weight:400; color:var(--color-text-dim);">${t('audiolab.stage4Acquisition.wizard.chkAdaptiveTailSub', 'cuts capture when envelope drops below -60 dBFS')}</span>
          </label>
        </div>
      </div>

      <div class="stage3-wizard-art-card">
        <img src="${getWizardArtImg(2)}" alt="Acoustic Burst &amp; Time Windowing" class="wizard-art-img-full" onerror="this.src='wizard/art2_white.webp'" />
        <div class="wizard-art-gradient-overlay"></div>
        <div class="wizard-art-content-bottom">
          <div class="wizard-art-title">${t('audiolab.stage4Acquisition.wizard.art2Title', 'Acoustic Burst &amp; Time Windowing')}</div>
          <div class="wizard-art-sub">${t('audiolab.stage4Acquisition.wizard.art2Sub', '{sec}s excitation window with auto-tail acoustic gating.').replace('{sec}', config.burstDurationSec.toFixed(2))}</div>
        </div>
      </div>
    </div>
  `;
}

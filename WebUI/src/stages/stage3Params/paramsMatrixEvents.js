import { escapeHtml } from './paramsHelpers.js';

export function bindStep3Events(ctx) {
  const { overlay, config, targetInfo } = ctx;

  const btnClearMat = overlay.querySelector('#btnClearMatrixControls');
  if (btnClearMat) {
    btnClearMat.addEventListener('click', () => {
      config.controls = [];
      ctx.render();
    });
  }

  const btnAdd = overlay.querySelector('#btnAddParamRow');
  if (btnAdd) {
    btnAdd.addEventListener('click', () => {
      const newIdx = config.controls.length + 1;
      const defaultMethod = targetInfo?.isPlugin ? 'VST_PARAM' : (targetInfo?.midi ? 'MIDI_CC' : 'MANUAL');
      let defaultParamIdx = 0;
      let defaultName = `Parameter ${newIdx}`;
      let defaultCc = 74;

      if (targetInfo?.isPlugin && Array.isArray(targetInfo.parameters) && targetInfo.parameters.length > 0) {
        const usedIndices = new Set(config.controls.map(c => c.paramIndex));
        const nextParam = targetInfo.parameters.find(p => !usedIndices.has(p.index)) || targetInfo.parameters[0];
        defaultParamIdx = nextParam.index;
        defaultName = nextParam.name;
      } else if (defaultMethod === 'MIDI_CC') {
        const usedCcs = new Set(config.controls.map(c => c.cc));
        const commonCcs = [74, 71, 73, 72, 1, 7, 10, 11];
        defaultCc = commonCcs.find(cc => !usedCcs.has(cc)) || (70 + newIdx);
        defaultName = `CC #${defaultCc}`;
      }

      config.controls.push({
        id: `param_${Date.now()}_${newIdx}`,
        name: defaultName,
        type: 'Knob',
        steps: 4,
        minPct: 0,
        maxPct: 100,
        controlMethod: defaultMethod,
        paramIndex: defaultParamIdx,
        cc: defaultCc,
        nrpn: 0,
        sysex: '',
        isExpanded: true
      });
      ctx.render();
    });
  }

  overlay.querySelectorAll('[data-ctrl-field]').forEach(el => {
    el.addEventListener('change', (e) => {
      const idx = parseInt(e.target.dataset.idx, 10);
      const field = e.target.dataset.ctrlField;
      if (!config.controls[idx]) return;

      if (field === 'steps') {
        if (e.target.value === 'custom') {
          config.controls[idx].isCustomSteps = true;
          if (typeof config.controls[idx].steps !== 'number' || config.controls[idx].steps < 1) {
            config.controls[idx].steps = 4;
          }
        } else {
          config.controls[idx].isCustomSteps = false;
          config.controls[idx].steps = parseInt(e.target.value, 10) || 1;
        }
        ctx.render();
      } else if (field === 'customSteps') {
        const val = parseInt(e.target.value, 10);
        config.controls[idx].steps = Math.max(1, Math.min(64, isNaN(val) ? 4 : val));
        config.controls[idx].isCustomSteps = true;
        ctx.render();
      } else if (field === 'minPct' || field === 'maxPct') {
        config.controls[idx][field] = parseFloat(e.target.value) || 0;
        ctx.render();
      } else if (field === 'name') {
        config.controls[idx].name = e.target.value;
      } else if (field === 'controlMethod') {
        config.controls[idx].controlMethod = e.target.value;
        ctx.render();
      } else if (field === 'paramIndex') {
        const pIdx = parseInt(e.target.value, 10);
        config.controls[idx].paramIndex = pIdx;
        if (targetInfo?.parameters) {
          const found = targetInfo.parameters.find(p => p.index === pIdx);
          if (found && (config.controls[idx].name.startsWith('Param') || !config.controls[idx].name)) {
            config.controls[idx].name = found.name;
          }
        }
        ctx.render();
      } else if (field === 'cc') {
        config.controls[idx].cc = parseInt(e.target.value, 10) || 0;
        ctx.render();
      } else if (field === 'nrpn') {
        config.controls[idx].nrpn = parseInt(e.target.value, 10) || 0;
        ctx.render();
      } else if (field === 'sysex') {
        config.controls[idx].sysex = e.target.value;
      }
    });
  });

  overlay.querySelectorAll('input[data-action="filter-vst-params"]').forEach(filterInput => {
    filterInput.addEventListener('input', (e) => {
      const idx = parseInt(e.target.dataset.idx, 10);
      const query = e.target.value.toLowerCase().trim();
      if (!config.controls[idx]) return;
      config.controls[idx].paramFilterQuery = e.target.value;

      const parentContainer = filterInput.parentElement;
      const selectEl = parentContainer ? parentContainer.querySelector('select[data-ctrl-field="paramIndex"]') : null;
      if (selectEl && targetInfo?.parameters) {
        const filtered = query
          ? targetInfo.parameters.filter(p => (`#${p.index} ${p.name || ''} ${p.label || ''}`).toLowerCase().includes(query))
          : targetInfo.parameters;

        selectEl.innerHTML = filtered.map(p => `
          <option value="${p.index}" ${config.controls[idx].paramIndex === p.index ? 'selected' : ''}>
            #${p.index}: ${escapeHtml(p.name)} ${p.label ? '(' + escapeHtml(p.label) + ')' : ''}
          </option>
        `).join('');

        if (filtered.length > 0 && !filtered.some(p => p.index === config.controls[idx].paramIndex)) {
          config.controls[idx].paramIndex = filtered[0].index;
          config.controls[idx].name = filtered[0].name || config.controls[idx].name;
          const rowHeader = filterInput.closest('[style*="border-bottom"]');
          const nameInput = rowHeader ? rowHeader.querySelector('input[data-ctrl-field="name"]') : null;
          if (nameInput) nameInput.value = config.controls[idx].name;
        }
      }
    });
  });

  overlay.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const act = e.currentTarget.dataset.action;
      const idx = parseInt(e.currentTarget.dataset.idx, 10);
      if (act === 'toggle-adv') {
        config.controls[idx].isExpanded = !config.controls[idx].isExpanded;
        ctx.render();
      } else if (act === 'remove-row') {
        config.controls.splice(idx, 1);
        ctx.render();
      } else if (act === 'move-up' && idx > 0) {
        const temp = config.controls[idx];
        config.controls[idx] = config.controls[idx - 1];
        config.controls[idx - 1] = temp;
        ctx.render();
      } else if (act === 'move-down' && idx < config.controls.length - 1) {
        const temp = config.controls[idx];
        config.controls[idx] = config.controls[idx + 1];
        config.controls[idx + 1] = temp;
        ctx.render();
      }
    });
  });
}

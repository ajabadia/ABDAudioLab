import { MASTER_PRESETS, STIMULUS_TYPES } from '../stage3_data.js';

export function bindWizardNavEvents(ctx) {
  const { overlay, dismiss, onSave, onCancel } = ctx;

  const btnClose = overlay.querySelector('#btnModalCloseConfig');
  if (btnClose) {
    btnClose.addEventListener('click', () => {
      dismiss();
      onCancel();
    });
  }

  const btnCancel = overlay.querySelector('#btnModalCancel');
  if (btnCancel) {
    btnCancel.addEventListener('click', () => {
      dismiss();
      onCancel();
    });
  }

  overlay.querySelectorAll('.wizard-step').forEach(stepEl => {
    stepEl.addEventListener('click', (e) => {
      const stepNum = parseInt(e.currentTarget.dataset.step, 10);
      if (stepNum >= 1 && stepNum <= 4) {
        ctx.currentStep = stepNum;
        ctx.render();
      }
    });
  });

  const btnBack = overlay.querySelector('#btnWizardBack');
  if (btnBack) {
    btnBack.addEventListener('click', () => {
      if (ctx.currentStep > 1) {
        ctx.currentStep--;
        ctx.render();
      }
    });
  }

  const btnNext = overlay.querySelector('#btnWizardNext');
  if (btnNext) {
    btnNext.addEventListener('click', () => {
      if (ctx.currentStep < 4) {
        ctx.currentStep++;
        ctx.render();
      }
    });
  }

  const btnApply = overlay.querySelector('#btnWizardApply');
  if (btnApply) {
    btnApply.addEventListener('click', () => {
      dismiss();
      onSave(ctx.config);
    });
  }
}

export function bindStep1And2Events(ctx) {
  const { overlay, config } = ctx;

  const selPreset = overlay.querySelector('#selPresetQuick');
  if (selPreset) {
    selPreset.addEventListener('change', (e) => {
      if (e.target.value === 'blank_scratch') {
        config.typologyId = 'Custom';
        config.testName = 'Custom Profile';
        config.controls = [];
        ctx.render();
        return;
      }
      const found = MASTER_PRESETS.find(p => p.typologyId === e.target.value);
      if (found) {
        config.typologyId = found.typologyId;
        config.testName = found.displayName;
        config.stimulusType = found.stimulusType;
        config.burstDurationSec = found.burstDurationSec;
        config.captureMode = found.captureMode;
        config.controls = JSON.parse(JSON.stringify(found.defaultControls));
        ctx.render();
      }
    });
  }

  const chkShowAll = overlay.querySelector('#chkShowAllPresets');
  if (chkShowAll) {
    chkShowAll.addEventListener('change', (e) => {
      ctx.showAllPresets = e.target.checked;
      ctx.render();
    });
  }

  const txtName = overlay.querySelector('#txtTestName');
  if (txtName) {
    txtName.addEventListener('input', (e) => {
      config.testName = e.target.value;
    });
  }

  const selStim = overlay.querySelector('#selStimulusType');
  if (selStim) {
    selStim.addEventListener('change', (e) => {
      config.stimulusType = e.target.value;
      const sObj = STIMULUS_TYPES.find(s => s.id === config.stimulusType);
      const descEl = overlay.querySelector('#lblStimulusDesc');
      if (descEl && sObj) descEl.textContent = sObj.desc;
    });
  }

  const selDur = overlay.querySelector('#selDurationPreset');
  const txtDur = overlay.querySelector('#txtManualDuration');
  if (selDur && txtDur) {
    selDur.addEventListener('change', (e) => {
      if (e.target.value === 'custom') {
        txtDur.disabled = false;
        txtDur.style.opacity = '1';
        txtDur.style.cursor = 'text';
        txtDur.focus();
        txtDur.select();
      } else {
        txtDur.disabled = true;
        txtDur.style.opacity = '0.45';
        txtDur.style.cursor = 'not-allowed';
        config.burstDurationSec = parseFloat(e.target.value);
        txtDur.value = config.burstDurationSec.toFixed(2);
        ctx.render();
      }
    });

    txtDur.addEventListener('input', (e) => {
      const val = parseFloat(e.target.value);
      if (!isNaN(val) && val >= 0.1) {
        config.burstDurationSec = val;
      }
    });
  }

  const chkTail = overlay.querySelector('#chkAdaptiveTail');
  if (chkTail) {
    chkTail.addEventListener('change', (e) => {
      config.captureMode = e.target.checked ? 'ADAPTIVE_ENVELOPE' : 'FIXED_TIME';
    });
  }
}

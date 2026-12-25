import { t } from '../../locales/i18nHelper.js';
import { bindStage2WindowEvents } from './stage2Events.js';

export function bindStage2Listeners(container, state, ctx, sync) {
  const q = (sel) => container.querySelector(sel);
  const modalOverlay2A = q('#modalOverlay2A');
  const modalOverlay2B = q('#modalOverlay2B');
  const btnModalAction2A = q('#btnModalAction2A');
  const btnModalAction2B = q('#btnModalAction2B');
  const reportStatus2A = q('#reportStatus2A');
  const reportDetails2A = q('#reportDetails2A');
  const reportStatus2B = q('#reportStatus2B');
  const reportDetails2B = q('#reportDetails2B');

  const open2A = () => { modalOverlay2A.style.display = 'flex'; };
  const close2A = () => { modalOverlay2A.style.display = 'none'; };
  const open2B = () => { modalOverlay2B.style.display = 'flex'; };
  const close2B = () => { modalOverlay2B.style.display = 'none'; };

  if (q('#btnOpenModal2A')) q('#btnOpenModal2A').addEventListener('click', open2A);
  if (q('#btnOpenModal2B')) {
    q('#btnOpenModal2B').addEventListener('click', () => {
      if (!ctx.step2APassed && !ctx.isSynth) return;
      open2B();
    });
  }
  if (q('#btnModalClose2A')) q('#btnModalClose2A').addEventListener('click', close2A);
  if (q('#btnModalCancel2A')) q('#btnModalCancel2A').addEventListener('click', close2A);
  if (q('#btnModalClose2B')) q('#btnModalClose2B').addEventListener('click', close2B);
  if (q('#btnModalCancel2B')) q('#btnModalCancel2B').addEventListener('click', close2B);

  if (btnModalAction2A) {
    btnModalAction2A.addEventListener('click', () => {
      if (ctx.step2APassed) { close2A(); return; }
      btnModalAction2A.disabled = true;
      btnModalAction2A.textContent = t('audiolab.stage2.checkingNoise', 'Measuring Noise Floor...');
      reportStatus2A.textContent = '[ MEASURING... ]';
      reportStatus2A.style.color = 'var(--color-info)';
      reportDetails2A.textContent = 'Testing 400 ms with output completely muted to verify baseline silence...';

      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'startNoiseBaselineCheck' });
      } else {
        setTimeout(() => {
          sync.updateStep2AStatus(true, -51.8);
          btnModalAction2A.disabled = false;
          btnModalAction2A.textContent = t('audiolab.stage2.btnAcceptClose', 'Accept & Close');
        }, 600);
      }
    });
  }

  if (btnModalAction2B) {
    btnModalAction2B.addEventListener('click', () => {
      if (ctx.step2BPassed) {
        if (window.__JUCE__ && window.__JUCE__.backend) {
          window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'saveCalibrationProfile' });
        }
        close2B();
        return;
      }
      btnModalAction2B.disabled = true;
      btnModalAction2B.textContent = t('audiolab.stage2.measuringLatency', 'Calculating Round-Trip Latency...');
      reportStatus2B.textContent = '[ EMITTING SWEEP... ]';
      reportStatus2B.style.color = 'var(--color-info)';
      reportDetails2B.textContent = 'Emitting logarithmic sinusoidal sweep to measure delay, SNR, and response...';

      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'startPhysicalLoopbackSweep' });
      } else {
        setTimeout(() => {
          sync.applyCompletedCalibrationMetrics({
            latencySamples: 72,
            latencyMs: 1.50,
            snrDb: 94.2,
            noiseFloorDbfs: -51.8,
            gainTrimDb: 0.05,
            flatnessDb: 0.12
          });
          btnModalAction2B.disabled = false;
          btnModalAction2B.textContent = t('audiolab.stage2.btnApplyClose', 'Apply Calibration & Close');
        }, 1400);
      }
    });
  }

  if (q('#btnBypassCalibration')) q('#btnBypassCalibration').addEventListener('click', sync.handleBypass);
  if (q('#btnModalBypass2A')) q('#btnModalBypass2A').addEventListener('click', sync.handleBypass);
  if (q('#btnModalBypass2B')) q('#btnModalBypass2B').addEventListener('click', sync.handleBypass);

  if (q('#btnOpenAudioSettings')) {
    q('#btnOpenAudioSettings').addEventListener('click', () => {
      if (typeof state.openAudioSettings === 'function') state.openAudioSettings();
    });
  }

  const btnSaveCalProfile = q('#btnSaveCalProfile');
  if (btnSaveCalProfile) {
    btnSaveCalProfile.addEventListener('click', () => {
      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'saveCalibrationProfile' });
        btnSaveCalProfile.textContent = 'Profile Saved';
        setTimeout(() => { btnSaveCalProfile.textContent = t('audiolab.stage2.btnSaveProfile', 'Save Calibrated Profile'); }, 2000);
      }
    });
  }

  bindStage2WindowEvents(container, ctx, sync);
}

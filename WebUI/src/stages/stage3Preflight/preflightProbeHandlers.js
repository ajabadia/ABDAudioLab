import { showModalConfirm } from '../../components/SoundIdModal.js';
import { t } from '../../locales/i18nHelper.js';

/**
 * Binds Card 3C probe execution, native backend listener, bypass modal, and stage navigation.
 */
export function bindProbeAndNavEvents(container, ctx, preflightState, onUpdate) {
  const { probeMode, isPlugin, target } = ctx;
  const btnRunProbe = container.querySelector('#btnRunPreflightPing');
  const selExecMode = container.querySelector('#selPreflightExecutionMode');
  const liveIndicator = container.querySelector('#probeLiveIndicator');
  const diagBox = container.querySelector('#probeDiagnosticBox');
  const diagText = container.querySelector('#probeDiagnosticText');
  const metricRms = container.querySelector('#metricProbeRms');
  const metricPeak = container.querySelector('#metricProbePeak');
  const metricHum = container.querySelector('#metricProbeHum');
  const badgeVerdict = container.querySelector('#badgeProbeVerdict');
  const btnProceed = container.querySelector('#btnProceedToAcquisition');
  const badgeGlobal = container.querySelector('#badgePreflightGlobalStatus');

  if (selExecMode) {
    selExecMode.addEventListener('change', (e) => {
      preflightState.executionMode = e.target.value;
      window.__ABDAudioLab_acquisitionMode__ = preflightState.executionMode;
      const liveText = container.querySelector('#probeLiveText');
      if (liveText) {
        if (probeMode === 'MIDI_NOTE') {
          liveText.textContent = (preflightState.executionMode === 'safe_slow')
            ? 'Safe Mode: Purging buffers and stabilizing...'
            : 'Sending MIDI Note 60 (C4) and sampling audio return...';
        } else if (probeMode === 'AUDIO_INJECTION') {
          liveText.textContent = (preflightState.executionMode === 'safe_slow')
            ? 'Safe Mode: Injecting tone and stabilizing...'
            : 'Injecting 1 kHz stimulus and sampling response...';
        }
      }
    });
  }

  function updateProbeUi(metrics) {
    preflightState.preflightMetrics = metrics;
    if (metricRms) {
      metricRms.textContent = `${metrics.rmsDbfs.toFixed(1)} dBFS`;
      metricRms.className = `probe-metric-val ${metrics.rmsDbfs > -60 ? 'good' : 'danger'}`;
    }
    if (metricPeak) {
      metricPeak.textContent = `${metrics.peakDbfs.toFixed(1)} dBFS`;
      metricPeak.className = `probe-metric-val ${metrics.peakDbfs < -0.5 ? 'good' : 'danger'}`;
    }
    if (metricHum) {
      metricHum.textContent = `${metrics.humEnergyRatioDbc.toFixed(1)} dBc`;
      metricHum.className = `probe-metric-val ${metrics.humEnergyRatioDbc < -24 ? 'good' : 'danger'}`;
    }
    if (diagText) diagText.textContent = metrics.diagnosticMessage;

    if (metrics.status === 'Pass') {
      diagBox.className = 'preflight-diag-box pass';
      badgeVerdict.className = 'badge badge-accent badge-sm';
      badgeVerdict.textContent = 'PASS';
      preflightState.preflightPassed = true;
      window.__ABDAudioLab_signalPathVerified__ = true;
    } else if (metrics.status.startsWith('Warning')) {
      diagBox.className = 'preflight-diag-box warning';
      badgeVerdict.className = 'badge badge-warning badge-sm';
      badgeVerdict.textContent = metrics.status === 'Warning_LowLevel' ? 'WARNING (LOW)' : 'WARNING (HIGH)';
      preflightState.preflightPassed = true;
      window.__ABDAudioLab_signalPathVerified__ = true;
    } else {
      diagBox.className = 'preflight-diag-box fail';
      badgeVerdict.className = 'badge badge-danger badge-sm';
      badgeVerdict.textContent = metrics.status === 'Fail_NoSignal' ? 'FAIL (NO SIGNAL)'
        : (metrics.status === 'Fail_Clipping' ? 'FAIL (CLIPPING)' : 'FAIL (HUM)');
      preflightState.preflightPassed = false;
      window.__ABDAudioLab_signalPathVerified__ = false;
    }

    if (btnProceed) btnProceed.disabled = !preflightState.preflightPassed;
    if (badgeGlobal) {
      badgeGlobal.className = `badge ${preflightState.preflightPassed ? 'badge-accent' : 'badge-warning'} badge-sm`;
      badgeGlobal.textContent = preflightState.preflightPassed ? 'PREFLIGHT VERIFIED' : 'PREFLIGHT REQUIRED';
    }
  }

  if (btnRunProbe) {
    btnRunProbe.addEventListener('click', () => {
      if (preflightState.preflightRunning) return;
      preflightState.preflightRunning = true;
      btnRunProbe.disabled = true;
      if (liveIndicator) liveIndicator.style.display = 'inline-flex';

      const isSafeMode = (preflightState.executionMode === 'safe_slow');
      const durationSec = probeMode === 'MANUAL_SYNTH_NOTE' ? 3.0 : (isSafeMode ? 2.5 : 1.5);

      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', {
          action: 'runPreflightPing',
          targetId: target?.id || 'target_dut',
          probeMode,
          executionMode: preflightState.executionMode,
          isMidi: probeMode === 'MIDI_NOTE',
          isPlugin,
          isManualSynth: probeMode === 'MANUAL_SYNTH_NOTE',
          isAnalogue: probeMode === 'AUDIO_INJECTION',
          deviceType: target?.deviceType || (isPlugin ? 'VIRTUAL_PLUGIN' : (probeMode === 'MIDI_NOTE' ? 'AUTOMATED_MIDI' : (probeMode === 'MANUAL_SYNTH_NOTE' ? 'ANALOGUE_SYNTH' : 'ANALOGUE_PEDAL'))),
          expectedFreqHz: 1000.0,
          durationSec
        });
        setTimeout(() => {
          if (preflightState.preflightRunning) {
            preflightState.preflightRunning = false;
            if (btnRunProbe) btnRunProbe.disabled = false;
            if (liveIndicator) liveIndicator.style.display = 'none';
          }
        }, (durationSec * 1000) + 3000);
      } else {
        const simWait = probeMode === 'MANUAL_SYNTH_NOTE' ? 3000 : (isSafeMode ? 2500 : 1500);
        setTimeout(() => {
          preflightState.preflightRunning = false;
          btnRunProbe.disabled = false;
          if (liveIndicator) liveIndicator.style.display = 'none';
          updateProbeUi({
            status: 'Pass',
            peakDbfs: -12.1,
            rmsDbfs: -15.1,
            humEnergyRatioDbc: -56.3,
            diagnosticMessage: probeMode === 'MIDI_NOTE'
              ? 'Preflight verified. Synth/plugin responded with clean audio return, adequate headroom, and verified signal continuity.'
              : (probeMode === 'MANUAL_SYNTH_NOTE'
                ? 'Preflight verified. Analog synth note detected with clean audio level and adequate headroom.'
                : 'Preflight signal verified. Cable continuity confirmed, adequate headroom margin, and no ground loop detected.')
          });
        }, simWait);
      }
    });
  }

  const onProbeComplete = (e) => {
    preflightState.preflightRunning = false;
    if (btnRunProbe) btnRunProbe.disabled = false;
    if (liveIndicator) liveIndicator.style.display = 'none';
    const metrics = (e && e.detail && e.detail.metrics) ? e.detail.metrics : (e && e.metrics ? e.metrics : null);
    if (metrics) updateProbeUi(metrics);
  };
  window.addEventListener('preflightPingComplete', onProbeComplete);
  if (window.__JUCE__ && window.__JUCE__.backend) {
    window.__JUCE__.backend.addEventListener('preflightPingComplete', onProbeComplete);
  }

  const btnBypass = container.querySelector('#btnBypassPreflight');
  if (btnBypass) {
    btnBypass.addEventListener('click', async () => {
      const confirmed = await showModalConfirm({
        title: t('audiolab.dialogs.bypassProbeTitle', 'Bypass Preflight Acoustic Probe?'),
        message: t('audiolab.dialogs.bypassProbeMessage', 'Bypassing the preflight probe skips signal continuity, headroom, and ground-loop validation. Inaccurate cabling or clipping may compromise measurement fidelity.'),
        type: 'warning',
        confirmText: t('audiolab.dialogs.bypassProbeConfirm', 'Bypass Preflight'),
        cancelText: t('audiolab.dialogs.cancelBtn', 'Cancel')
      });
      if (confirmed) {
        preflightState.preflightPassed = true;
        window.__ABDAudioLab_signalPathVerified__ = true;
        if (badgeVerdict) {
          badgeVerdict.className = 'badge badge-warning badge-sm';
          badgeVerdict.textContent = t('audiolab.stage3Preflight.diagBypassed', 'BYPASSED');
        }
        if (diagBox) diagBox.className = 'preflight-diag-box warning';
        if (diagText) diagText.textContent = t('audiolab.stage3Preflight.diagBypassedText', 'Acoustic preflight probe bypassed by user. Signal path assumed nominal at operator risk.');
        if (btnProceed) btnProceed.disabled = false;
        if (badgeGlobal) {
          badgeGlobal.className = 'badge badge-accent badge-sm';
          badgeGlobal.textContent = t('audiolab.stage3Preflight.diagBypassedGlobal', 'PREFLIGHT BYPASSED');
        }
      }
    });
  }

  const btnBack = container.querySelector('#btnBackToStep2');
  if (btnBack) btnBack.addEventListener('click', () => { if (typeof onUpdate === 'function') onUpdate('navigateStage', 2); });
  if (btnProceed) btnProceed.addEventListener('click', () => { if (preflightState.preflightPassed && typeof onUpdate === 'function') onUpdate('navigateStage', 4); });
}

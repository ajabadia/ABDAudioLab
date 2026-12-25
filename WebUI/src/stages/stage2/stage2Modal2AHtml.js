import { t } from '../../locales/i18nHelper.js';
import { getAudioInterfaceImage, getNoiseFloorImage } from './stage2Theme.js';

export function renderStage2Modal2AHtml(ctx) {
  const { audioDevName, devThemeClass, sampleRate, bufferSize, step2APassed, currentNoiseFloor } = ctx;
  return `
    <div id="modalOverlay2A" style="display:none; position:fixed; top:0; left:0; right:0; bottom:0; background:rgba(0, 0, 0, 0.75); backdrop-filter:blur(6px); z-index:99999; align-items:center; justify-content:center; padding:20px;">
      <div class="modal-dialog-watermarked" style="background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-lg, 12px); width:100%; max-width:820px; box-shadow:0 24px 60px rgba(0,0,0,0.7); display:flex; flex-direction:column; overflow:hidden; position:relative;">
        <div class="modal-watermark-art">
          <img src="${getNoiseFloorImage()}" class="modal-watermark-img theme-img-calibration-noise" alt="Watermark" />
          <div class="modal-watermark-fade"></div>
        </div>
        <div style="position:relative; z-index:2; display:flex; justify-content:space-between; align-items:center; padding:16px 20px; border-bottom:1px solid var(--color-panel-border); background:rgba(0,0,0,0.2);">
          <div style="display:flex; align-items:center; gap:12px;">
            <img src="${getAudioInterfaceImage(audioDevName)}" alt="Device" class="${devThemeClass}" style="width:36px; height:36px; object-fit:contain; border:none; background:transparent; padding:0;" onerror="this.src='interfaces/auidomididev_black.webp'" />
            <div>
              <div style="font-size:14px; font-weight:700; color:var(--color-text-main);">${t('audiolab.stage2.modal2ATitle', 'Step 2A: Input Noise Floor (Safety Baseline)')}</div>
              <div style="font-size:10.5px; color:var(--color-text-muted);">${audioDevName} • ${sampleRate}000 Hz • Buffer ${bufferSize} spls</div>
            </div>
          </div>
          <button id="btnModalClose2A" type="button" class="btn btn-outline btn-circle btn-sm" title="Close dialog" style="display:inline-flex; align-items:center; justify-content:center;">
            <svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18"></line><line x1="6" y1="6" x2="18" y2="18"></line></svg>
          </button>
        </div>
        <div style="position:relative; z-index:2; display:grid; grid-template-columns:1.2fr 0.8fr; gap:18px; padding:20px;">
          <div style="display:flex; flex-direction:column; gap:12px;">
            <div style="font-size:10.5px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.6px;">
              ${t('audiolab.stage2.prep2AInstructions', 'PHYSICAL PREPARATION INSTRUCTIONS (2A)')}
            </div>
            <div style="display:flex; flex-direction:column; gap:12px; font-size:12px;">
              <div style="display:flex; gap:12px; align-items:flex-start;">
                <span style="width:22px; height:22px; border-radius:50%; background:var(--color-panel-surface); border:1px solid var(--color-accent); color:var(--color-accent); font-size:11px; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0;">1</span>
                <div>
                  <strong style="color:var(--color-text-main); display:block;">${t('audiolab.stage2.step2A_1_Title', 'Disconnect Loopback Cable')}</strong>
                  <span style="color:var(--color-text-muted); font-size:11px;">${t('audiolab.stage2.step2A_1_Desc', 'Disconnect loopback cable. Unplug instruments and microphones from test inputs.')}</span>
                </div>
              </div>
              <div style="display:flex; gap:12px; align-items:flex-start;">
                <span style="width:22px; height:22px; border-radius:50%; background:var(--color-panel-surface); border:1px solid var(--color-accent); color:var(--color-accent); font-size:11px; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0;">2</span>
                <div>
                  <strong style="color:var(--color-text-main); display:block;">${t('audiolab.stage2.step2A_2_Title', 'Digital Output Muted')}</strong>
                  <span style="color:var(--color-text-muted); font-size:11px;">${t('audiolab.stage2.step2A_2_Desc', 'Digital output remains muted at 0.0f (-inf dBFS). Guarantees zero signal injection.')}</span>
                </div>
              </div>
              <div style="display:flex; gap:12px; align-items:flex-start;">
                <span style="width:22px; height:22px; border-radius:50%; background:var(--color-panel-surface); border:1px solid var(--color-accent); color:var(--color-accent); font-size:11px; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0;">3</span>
                <div>
                  <strong style="color:var(--color-text-main); display:block;">${t('audiolab.stage2.step2A_3_Title', 'Set Input Gain')}</strong>
                  <span style="color:var(--color-text-muted); font-size:11px;">${t('audiolab.stage2.step2A_3_Desc', 'Adjust preamp gain to nominal operating level. Do not modify after calibration.')}</span>
                </div>
              </div>
              <div style="display:flex; gap:12px; align-items:flex-start;">
                <span style="width:22px; height:22px; border-radius:50%; background:var(--color-panel-surface); border:1px solid var(--color-accent); color:var(--color-accent); font-size:11px; font-weight:700; display:flex; align-items:center; justify-content:center; flex-shrink:0;">4</span>
                <div>
                  <strong style="color:var(--color-text-main); display:block;">${t('audiolab.stage2.step2A_4_Title', 'Noise Baseline Check (400 ms)')}</strong>
                  <span style="color:var(--color-text-muted); font-size:11px;">${t('audiolab.stage2.step2A_4_Desc', 'Measures 400 ms of input to verify noise floor is below -45 dBFS and rule out feedback.')}</span>
                </div>
              </div>
            </div>
          </div>
          <div style="display:flex; flex-direction:column; gap:14px;">
            <div style="background:var(--color-panel-surface); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); padding:14px; display:flex; flex-direction:column; gap:10px;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.6px;">${t('audiolab.stage2.realtimeMonitor', 'REAL-TIME SIGNAL MONITOR')}</span>
                <span id="signalBadge2A" style="font-size:10px; font-weight:700; color:var(--color-accent);">${t('audiolab.stage2.idleSilent', '[Idle / Silent]')}</span>
              </div>
              <div style="background:rgba(0,0,0,0.4); border:1px solid var(--color-panel-border-dim); border-radius:4px; height:12px; position:relative; overflow:hidden; padding:2px;">
                <div id="signalBar2A" style="width:0%; height:100%; border-radius:2px; background:linear-gradient(90deg, var(--color-accent) 0%, var(--color-warning) 80%, var(--color-danger) 100%); transition:width 0.08s ease-out;"></div>
              </div>
              <div style="display:flex; justify-content:space-between; font-size:11px;">
                <span style="color:var(--color-text-muted);">${t('audiolab.stage2.inputLevel', 'Input Level:')}</span>
                <strong id="signalLevelText2A" style="font-family:var(--font-mono, monospace); color:var(--color-text-main);">-inf dBFS</strong>
              </div>
            </div>
            <div style="background:var(--color-panel-surface); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); padding:14px; display:flex; flex-direction:column; gap:8px; flex:1;">
              <div style="display:flex; justify-content:space-between; align-items:center;">
                <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); text-transform:uppercase; letter-spacing:0.6px;">${t('audiolab.stage2.reportTitle2A', '2A NOISE BASELINE REPORT')}</span>
                <span id="reportStatus2A" style="font-size:10px; font-weight:800; color:var(--color-warning);">${step2APassed ? '[ PASS ]' : '[ PENDING ]'}</span>
              </div>
              <div id="reportDetails2A" style="font-size:11.5px; color:var(--color-text-muted); line-height:1.45; background:rgba(0,0,0,0.2); border:1px solid var(--color-panel-border-dim); border-radius:4px; padding:10px; flex:1;">
                ${step2APassed
                  ? t('audiolab.stage2.reportPassed2A', 'Input noise baseline verified ({floor} dBFS). Idle level is nominal and safe.').replace('{floor}', typeof currentNoiseFloor === 'number' ? currentNoiseFloor.toFixed(1) : '--')
                  : t('audiolab.stage2.reportPending2A', 'Noise floor has not been verified yet. Click [Measure Noise Floor (400 ms)].')}
              </div>
            </div>
          </div>
        </div>
        <div style="position:relative; z-index:2; display:flex; justify-content:space-between; align-items:center; padding:14px 20px; border-top:1px solid var(--color-panel-border); background:rgba(0,0,0,0.2);">
          <button id="btnModalBypass2A" type="button" class="btn btn-sm btn-outline">${t('audiolab.stage2.btnBypass', 'Bypass Calibration')}</button>
          <div style="display:flex; gap:10px; align-items:center;">
            <button id="btnModalCancel2A" type="button" class="btn btn-sm btn-outline">${t('audiolab.common.cancel', 'Cancel')}</button>
            <button id="btnModalAction2A" type="button" class="btn btn-primary btn-lg">
              ${step2APassed ? t('audiolab.stage2.btnAcceptClose', 'Accept & Close') : t('audiolab.stage2.btnMeasure400', 'Measure Noise Floor (400 ms)')}
            </button>
          </div>
        </div>
      </div>
    </div>
  `;
}

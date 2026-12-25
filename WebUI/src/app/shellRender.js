import { t } from '../locales/i18nHelper.js';

export const shellRenderMethods = {
  renderShell() {
    const appEl = document.getElementById('app');
    appEl.innerHTML = `
      <div id="navBarContainer"></div>
      <div class="workspace-container">
        <aside class="workflow-sidebar ${this.isSidebarCollapsed ? 'collapsed' : ''}" id="workflowSidebar">
          <div class="sidebar-header">
            <span class="sidebar-title">${t('audiolab.stepper.workflow', 'WORKFLOW')}</span>
            <button id="sidebarCollapseBtn" class="sidebar-collapse-btn" title="${this.isSidebarCollapsed ? t('audiolab.stepper.expand', 'Expandir Workflow') : t('audiolab.stepper.collapse', 'Colapsar Workflow')}" aria-label="Toggle Workflow Sidebar">
              ${this.isSidebarCollapsed ? this.getChevronRightSvg() : this.getChevronLeftSvg()}
            </button>
          </div>
          <div class="${this.getStepClasses(1)}" data-stage="1" title="${this.getStepTooltip(1)}">
            <div class="step-icon">${this.getStepIconHtml(1)}</div>
            <div class="step-text">
              <span class="step-title">${t('audiolab.steps.step1', '1. Target & Routing')}</span>
              <span class="step-sub">${t('audiolab.steps.step1Sub', 'Hardware profile & topology')}</span>
            </div>
          </div>
          <div class="${this.getStepClasses(2)}" data-stage="2" title="${this.getStepTooltip(2)}">
            <div class="step-icon">${this.getStepIconHtml(2)}</div>
            <div class="step-text">
              <span class="step-title">${t('audiolab.steps.step2', '2. Interface Calibration')}</span>
              <span class="step-sub">${(this.selectedTarget && this.selectedTarget.isPlugin) ? t('audiolab.stage2.bypassNotice', 'Bypassed for digital VST') : t('audiolab.steps.step2Sub', 'Loopback latency & SNR')}</span>
            </div>
          </div>
          <div class="${this.getStepClasses(3)}" data-stage="3" title="${this.getStepTooltip(3)}">
            <div class="step-icon">${this.getStepIconHtml(3)}</div>
            <div class="step-text">
              <span class="step-title">${t('audiolab.steps.step3', '3. Hookup & Preflight')}</span>
              <span class="step-sub">${t('audiolab.steps.step3Sub', 'Physical wiring & ping test')}</span>
            </div>
          </div>
          <div class="${this.getStepClasses(4)}" data-stage="4" title="${this.getStepTooltip(4)}">
            <div class="step-icon">${this.getStepIconHtml(4)}</div>
            <div class="step-text">
              <span class="step-title">${t('audiolab.steps.step4', '4. Run Acquisition')}</span>
              <span class="step-sub">${t('audiolab.steps.step4Sub', 'Excitation & tracking')}</span>
            </div>
          </div>
          <div class="${this.getStepClasses(5)}" data-stage="5" title="${this.getStepTooltip(5)}">
            <div class="step-icon">${this.getStepIconHtml(5)}</div>
            <div class="step-text">
              <span class="step-title">${t('audiolab.steps.step5', '5. Export & Report')}</span>
              <span class="step-sub">${t('audiolab.steps.step5Sub', 'Metrología y validación')}</span>
            </div>
          </div>
          <div class="sidebar-summary-card" id="sidebarAudioDeviceCard" style="margin-top:auto; margin-bottom:8px; cursor:pointer;">
            <div class="sidebar-card-art-wrap" id="summaryAudioDeviceImgContainer">
              <img id="summaryAudioDeviceImg" src="${this.activeAudioDeviceImage || 'interfaces/realtek-audio.png'}" alt="Active Audio Interface" class="sidebar-card-art-img" onerror="this.src='interfaces/auidomididev_black.webp'" />
              <span id="summaryAudioDeviceFallback" class="sidebar-card-art-fallback" style="${this.activeAudioDeviceImage ? 'display:none;' : 'display:inline-flex;'}">I/O</span>
              <div class="sidebar-card-art-fade"></div>
            </div>
            <div class="sidebar-card-body">
              <div class="summary-card-title">AUDIO INTERFACE</div>
              <div class="summary-target-name" id="summaryAudioDeviceName" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Realtek High Definition Audio</div>
              <div class="summary-status-line" id="summaryAudioSampleRate" style="color:var(--color-text-main);">• 48000 Hz</div>
              <div class="summary-progress-line" id="summaryAudioBuffer">Buffer: <strong id="summaryAudioBufferVal" style="color:var(--color-accent); font-weight:700;">256 spls (5.33 ms)</strong></div>
            </div>
            <div class="sidebar-card-popup" id="popupAudioDevice">
              <div class="summary-card-title">AUDIO INTERFACE</div>
              <div class="summary-target-name" id="popupAudioDeviceName" style="white-space:nowrap; overflow:hidden; text-overflow:ellipsis;">Realtek High Definition Audio</div>
              <div class="summary-status-line" id="popupAudioSampleRate" style="color:var(--color-text-main);">• 48000 Hz</div>
              <div class="summary-progress-line" id="popupAudioBuffer">Buffer: <strong id="popupAudioBufferVal" style="color:var(--color-accent); font-weight:700;">256 spls (5.33 ms)</strong></div>
              <div style="font-size:9.5px; color:var(--color-text-dim); margin-top:4px; padding-top:4px; border-top:1px solid var(--color-panel-border);">Configurar Audio &amp; MIDI...</div>
            </div>
          </div>
          <div class="sidebar-summary-card" id="sidebarSummaryCard" style="margin-top:0; cursor:pointer;">
            <div class="sidebar-card-art-wrap" id="summaryTargetDeviceContainer">
              <img id="summaryTargetDeviceImg" src="${this.activeTargetImage || 'models/boss-ds1.webp'}" alt="Target Device" class="sidebar-card-art-img" onerror="this.style.display='none'; document.getElementById('summaryTargetDeviceFallback').style.display='inline-flex';" style="${this.activeTargetImage ? 'display:block;' : 'display:none;'}" />
              <span id="summaryTargetDeviceFallback" class="sidebar-card-art-fallback" style="${this.activeTargetImage ? 'display:none;' : 'display:inline-flex;'}">DEV</span>
              <div class="sidebar-card-art-fade"></div>
            </div>
            <div class="sidebar-card-body">
              <div class="summary-card-title">SESSION SUMMARY</div>
              <div class="summary-target-name" id="summaryTargetName">None Selected</div>
              <div class="summary-status-line" id="summaryLoopbackStatus">• Loopback: Uncalibrated</div>
              <div class="summary-progress-line" id="summaryProgressLine">Progress: ${this.currentStage} / 5 steps</div>
            </div>
            <div class="sidebar-card-popup" id="popupSessionSummary">
              <div class="summary-card-title">SESSION SUMMARY</div>
              <div class="summary-target-name" id="popupSummaryTargetName">None Selected</div>
              <div class="summary-status-line" id="popupSummaryLoopbackStatus">• Loopback: Uncalibrated</div>
              <div class="summary-progress-line" id="popupSummaryProgressLine">Progress: ${this.currentStage} / 5 steps</div>
            </div>
          </div>
        </aside>
        <main id="mainStageContent" class="stage-content"></main>
        <aside class="meters-sidebar">
          <div class="meters-title">TELEMETRÍA I/O</div>
          <div id="telemetryPeakReadout" style="font-family:var(--font-mono, monospace); font-variant-numeric:tabular-nums; font-size:11px; font-weight:700; color:var(--color-text-dim); background:rgba(0,0,0,0.25); border:1px solid var(--color-panel-border); padding:3px 0; border-radius:4px; text-align:center; width:96px; min-width:96px; max-width:96px; box-sizing:border-box; letter-spacing:0.5px; overflow:hidden; white-space:nowrap;">-inf dBFS</div>
          <div id="vuMetersMount" class="vu-meters-container"></div>
          <div id="telemetryStatusChip" style="font-size:9px; font-weight:700; text-transform:uppercase; letter-spacing:0.6px; padding:4px 8px; border-radius:12px; background:rgba(0, 230, 118, 0.12); color:var(--color-accent); border:1px solid rgba(0, 230, 118, 0.3); text-align:center; width:100%; box-sizing:border-box;">● IDLE / READY</div>
        </aside>
        <aside id="copilot-mount" class="copilot-shell-slot"></aside>
      </div>
      <div id="virtualKeyboardMount"></div>
    `;
  }
};

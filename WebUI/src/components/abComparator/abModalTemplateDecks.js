/**
 * Deck A & Deck B HTML template builder for UniversalABComparatorModal.
 */

import { t } from '../../locales/i18nHelper.js';

export function buildDeckHtml(deckKey) {
  const isA = deckKey === 'a';
  const U = isA ? 'A' : 'B';
  const badgeClass = isA ? 'badge-accent' : 'badge-info';
  const badgeLabel = isA ? t('audiolab.comparator.deckA', 'DECK A') : t('audiolab.comparator.deckB', 'DECK B');
  const titleLabel = isA
    ? t('audiolab.comparator.referenceSource', 'Reference Source')
    : t('audiolab.comparator.candidateSource', 'Candidate / VST3 Model');
  const dropShow = isA ? '' : 'style="display:none;"';
  const vstShow = isA ? 'style="display:none; flex-direction:column; gap:10px;"' : 'style="display:flex; flex-direction:column; gap:10px;"';
  const dropTitle = isA ? 'Click or Drag &amp; Drop reference WAV or Sampler Bank' : 'Click or Drag &amp; Drop candidate WAV or Sampler Bank';
  const dropLabel = isA ? t('audiolab.comparator.dropWavA', 'Drop Reference WAV File Here') : t('audiolab.comparator.dropWavB', 'Drop Candidate WAV File Here');
  const dropSub = isA
    ? t('audiolab.comparator.dropWavSub', 'or click to browse from filesystem (PCM 24-bit / Float32)')
    : t('audiolab.comparator.dropWavSub', 'or click to browse from filesystem');
  const trackLabel = isA ? t('audiolab.comparator.loadedTrack', 'Loaded Track:') : t('audiolab.comparator.loadedTrack', 'Model / Track:');
  const defTrack = isA ? 'hardware_take_analogue.wav' : 'Dexed VST3 (Fast Bounce Buffer)';
  const defFmt = isA ? '48 kHz | 24-bit Stereo' : '48 kHz | Float32 Stereo';
  const defLvl = isA ? '-12.4 dBFS | -18.6 dBFS RMS' : '-12.1 dBFS | -18.4 dBFS RMS';

  const sourceOptions = isA
    ? `
      <option value="wav_file">${t('audiolab.comparator.sourceWav', 'Pre-recorded WAV File')}</option>
      <option value="sampler_bank">${t('audiolab.comparator.sourceSampler', 'Sampler Bank / Capsule (.sf2, .sfz.zip, .neuronikmodel...)')}</option>
      <option value="vst_plugin">${t('audiolab.comparator.sourceVst', 'VST3 Plugin Reference')}</option>
      <option value="live_hardware">${t('audiolab.comparator.sourceLive', 'Live Audio Input (Interface Return)')}</option>
    `
    : `
      <option value="vst_plugin" selected>${t('audiolab.comparator.sourceVstCandidate', 'VST3 Plugin (Safe / Fast Bounce)')}</option>
      <option value="sampler_bank">${t('audiolab.comparator.sourceSampler', 'Sampler Bank / Capsule (.sf2, .sfz.zip, .neuronikmodel...)')}</option>
      <option value="wav_file">${t('audiolab.comparator.sourceWav', 'Pre-recorded WAV File')}</option>
      <option value="live_hardware">${t('audiolab.comparator.sourceLive', 'Live Audio Input (Interface Return)')}</option>
    `;

  return `
    <div class="ab-deck-card">
      <div class="ab-deck-header">
        <span class="ab-deck-title">
          <span class="badge ${badgeClass} badge-xs">${badgeLabel}</span>
          ${titleLabel}
        </span>
        <select id="deck${U}SourceSelect" class="ab-source-select">${sourceOptions}</select>
      </div>

      <div id="dropzone${U}" class="ab-dropzone" ${dropShow} tabindex="0" role="button" title="${dropTitle}">
        <svg class="ab-dropzone-icon" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
          <path d="M21 15v4a2 2 0 0 1-2 2H5a2 2 0 0 1-2-2v-4"></path>
          <polyline points="17 8 12 3 7 8"></polyline>
          <line x1="12" y1="3" x2="12" y2="15"></line>
        </svg>
        <span id="dropzone${U}Label" class="ab-dropzone-label">${dropLabel}</span>
        <span class="ab-dropzone-sub">${dropSub}</span>
        <input type="file" id="fileInput${U}" multiple accept=".wav,.aif,.aiff,.flac,.sf2,.sfz,.dspreset,.nki,.vstpreset,.multisample,.xpm,.xpn,.adv,.exs,.talsmpl,.txprog,.kmp,.dls,.pti,.xrni,.zbp,.krz,.akp,.sxt,.dwp,.dwpatch,.neuronikmodel,.abdsmpl,.zip" style="display:none;" />
      </div>

      <div id="deck${U}SamplerConfig" style="display:none; justify-content:space-between; align-items:center; gap:8px; padding:6px 10px; border:1px solid var(--color-panel-border); border-radius:6px; background:rgba(0,0,0,0.16); font-size:11px;">
        <span id="deck${U}SamplerSummary" style="color:var(--color-text-dim); overflow:hidden; text-overflow:ellipsis; white-space:nowrap;">${t('audiolab.comparator.samplerPendingDrop', 'No bank loaded yet. Drop .sf2, .sfz.zip, .neuronikmodel, or .abdsmpl.zip.')}</span>
        <button id="abSaveCapsule${U}" type="button" class="btn btn-xs btn-outline" style="white-space:nowrap; font-weight:600;" disabled>${t('audiolab.comparator.saveCapsuleBtn', 'Save Capsule (.abdsmpl.zip)')}</button>
      </div>

      <div id="deck${U}VstConfig" ${vstShow}>
        <div style="display:flex; gap:8px; align-items:center;">
          <select id="vstPluginSelect${U}" class="ab-source-select" style="flex:1; min-width:0;" title="Select indexed VST3 Plugin"></select>
          <button id="abOpenVst${U}" type="button" class="btn btn-xs btn-outline" style="font-weight:600; white-space:nowrap; padding:4px 10px; display:inline-flex; align-items:center; gap:5px;" title="Open native VST3 plugin window">
            <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
              <rect x="3" y="3" width="18" height="18" rx="2" ry="2"></rect>
              <line x1="3" y1="9" x2="21" y2="9"></line>
              <line x1="9" y1="21" x2="9" y2="9"></line>
            </svg>
            <span>${t('audiolab.comparator.openGui', 'Open GUI')}</span>
          </button>
        </div>
        <div style="display:flex; justify-content:space-between; align-items:center; flex-wrap:wrap; gap:8px;">
          <div style="display:flex; align-items:center; gap:6px;">
            <span style="font-size:11px; font-weight:600; color:var(--color-text-dim);">${t('audiolab.comparator.execMode', 'Execution Mode:')}</span>
            <select id="vstModeSelect${U}" class="ab-source-select" style="font-size:11px; padding:3px 8px;">
              <option value="turbo" selected>${t('audiolab.comparator.modeTurbo', 'Mode: Turbo (RAM offline)')}</option>
              <option value="realtime">${t('audiolab.comparator.modeRealtime', 'Mode: Live (Audition)')}</option>
              <option value="safe_slow">${t('audiolab.comparator.modeSafe', 'Mode: Safe (Stabilization pauses)')}</option>
            </select>
          </div>
          <div style="display:flex; gap:6px; font-size:11px;">
            <span class="ab-status-chip good" title="Memory pre-allocated prior to stream.">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
              ${t('audiolab.comparator.zeroAlloc', 'Zero-Alloc')}
            </span>
            <span class="ab-status-chip good" title="-0.5 dBFS dynamic headroom ceiling guard active.">
              <svg width="10" height="10" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3"><polyline points="20 6 9 17 4 12"></polyline></svg>
              ${t('audiolab.comparator.guardDb', '-0.5 dBFS Guard')}
            </span>
          </div>
        </div>
      </div>

      <div id="deck${U}HardwareConfig" style="display:none; flex-direction:column; gap:8px;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:8px;">
          <span style="font-size:11px; font-weight:600; color:var(--color-text-dim); white-space:nowrap;">${t('audiolab.comparator.inputRouting', 'Input Channel Routing:')}</span>
          <select id="hardwareChannelSelect${U}" class="ab-source-select" style="flex:1; min-width:0;"></select>
        </div>
        <div style="font-size:10px; color:var(--color-text-dim);">
          ${t('audiolab.comparator.hardwareChannelDesc', 'Real hardware input channels detected from audio device driver.')}
        </div>
      </div>

      <div class="ab-deck-info">
        <div class="ab-info-row"><span>${trackLabel}</span><span id="deck${U}TrackName" class="ab-info-val">${defTrack}</span></div>
        <div class="ab-info-row"><span>${t('audiolab.comparator.formatSr', 'Format & Sample Rate:')}</span><span id="deck${U}Format" class="ab-info-val">${defFmt}</span></div>
        <div class="ab-info-row"><span>${t('audiolab.comparator.peakRms', 'Peak & RMS Level:')}</span><span id="deck${U}Levels" class="ab-info-val">${defLvl}</span></div>
      </div>
    </div>
  `;
}

import { showModalAlert } from '../../components/SoundIdModal.js';
import { t } from '../../locales/i18nHelper.js';
import { morphAndAdvance } from './eventsSelection.js';

export function bindVst3Events(container, s1, state, renderFn) {
  container.querySelector('#btnViewPluginGrid')?.addEventListener('click', () => {
    s1.pluginViewMode = 'grid';
    try { localStorage.setItem('abdaudiolab_vst_view_mode', 'grid'); } catch (_) {}
    renderFn();
  });

  container.querySelector('#btnViewPluginList')?.addEventListener('click', () => {
    s1.pluginViewMode = 'list';
    try { localStorage.setItem('abdaudiolab_vst_view_mode', 'list'); } catch (_) {}
    renderFn();
  });

  container.querySelectorAll('.vst-plugin-card').forEach(card => {
    card.addEventListener('click', (e) => {
      e.stopPropagation();
      const idx = parseInt(card.getAttribute('data-plugin-idx'), 10);
      const p = (state.availablePlugins || [])[idx];
      if (!p) return;
      morphAndAdvance(container, card, '.model-item-card, .model-list-item', () => {
        const cover = s1.resolvePluginCover(p);
        s1.setCandidateTarget({
          id: p.uniqueId ? String(p.uniqueId) : (p.fileOrIdentifier || p.name),
          name: p.name,
          shortName: p.name,
          category: p.category || (p.isInstrument ? 'Virtual Instrument' : 'Virtual Effect'),
          deviceType: 'VIRTUAL_PLUGIN',
          image: cover,
          customImage: cover,
          midi: !!p.isInstrument,
          isPlugin: true,
          pluginData: p
        });
        if (typeof state.loadPlugin === 'function') state.loadPlugin(p);
        renderFn();
      });
    });
  });

  container.querySelector('#btnRescanPlugins')?.addEventListener('click', () => {
    if (typeof state.openPluginScan === 'function') state.openPluginScan();
  });
  container.querySelector('#btnScanFirstPlugins')?.addEventListener('click', () => {
    if (typeof state.openPluginScan === 'function') state.openPluginScan();
  });
  container.querySelector('#btnBrowseVst3')?.addEventListener('click', () => {
    if (typeof state.loadPluginFromFile === 'function') state.loadPluginFromFile();
  });

  const btnChangeVst = container.querySelector('#btnChangeVst') || container.querySelector('#btnUnloadVst3');
  if (btnChangeVst) {
    btnChangeVst.addEventListener('click', () => {
      s1.setCandidateTarget(null);
      if (state.selectedTarget && state.selectedTarget.isPlugin) state.selectedTarget = null;
      state.activePlugin = null;
      if (typeof state.unloadPlugin === 'function') state.unloadPlugin();
      renderFn();
    });
  }

  container.querySelector('#btnTogglePluginGuiLocked')?.addEventListener('click', () => {
    if (state.isPluginWindowOpen && typeof state.closePluginGui === 'function') state.closePluginGui();
    else if (typeof state.openPluginGui === 'function') state.openPluginGui();
  });

  container.querySelector('#btnCaptureVstImageLocked')?.addEventListener('click', () => {
    if (typeof state.captureVstImage === 'function') state.captureVstImage();
  });

  const btnImportCoverLocked = container.querySelector('#btnImportVstCoverLocked');
  const fileCoverLocked = container.querySelector('#fileVstCoverLocked');
  if (btnImportCoverLocked && fileCoverLocked) {
    btnImportCoverLocked.addEventListener('click', () => fileCoverLocked.click());
    fileCoverLocked.addEventListener('change', (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = (ev) => {
        const dataUrl = ev.target.result;
        if (state.selectedTarget) { state.selectedTarget.image = dataUrl; state.selectedTarget.customImage = dataUrl; }
        if (s1.candidateTarget) { s1.candidateTarget.image = dataUrl; s1.candidateTarget.customImage = dataUrl; }
        s1.notifyCandidateChanged(state.selectedTarget || s1.candidateTarget);
        renderFn();
      };
      reader.readAsDataURL(file);
    });
  }

  container.querySelector('#btnOpenVirtualKeyboardLocked')?.addEventListener('click', () => {
    if (typeof state.toggleVirtualKeyboard === 'function') state.toggleVirtualKeyboard(true);
    else if (window.app && typeof window.app.toggleVirtualKeyboard === 'function') window.app.toggleVirtualKeyboard(true);
  });

  const btnAuditVstLocked = container.querySelector('#btnAuditVst3Locked');
  const auditResultsBox = container.querySelector('#vst3AuditResultsBox');
  if (btnAuditVstLocked && auditResultsBox) {
    btnAuditVstLocked.addEventListener('click', async () => {
      const pluginPath = state.activePlugin?.fileOrIdentifier || state.selectedTarget?.fileOrIdentifier || state.activePlugin?.path;
      if (!pluginPath) {
        showModalAlert({
          title: t('audiolab.stage1.auditNoPluginTitle', 'Plugin no encontrado'),
          message: t('audiolab.stage1.auditNoPluginMsg', 'No se ha detectado una ruta válida de archivo .vst3 para auditar.'),
          type: 'warning'
        });
        return;
      }

      auditResultsBox.style.display = 'block';
      auditResultsBox.innerHTML = `<div style="display:flex; align-items:center; gap:8px; color:var(--color-accent);"><span>${t('audiolab.stage1.auditRunning', 'Ejecutando auditoría metrológica de determinismo y estado en arnés virtual headless...')}</span></div>`;
      btnAuditVstLocked.disabled = true;

      try {
        const adapter = state.guideAdapter || window.app?.guideAdapter || window.labGuideAdapter;
        if (!adapter || typeof adapter.callMcpTool !== 'function') throw new Error('Puente metrológico MCP no disponible.');

        const res = await adapter.callMcpTool('audiolab_render_vst3', { action: 'audit', plugin: pluginPath, durSec: 1.0, midiNote: 60 });
        let auditData = res;
        if (res?.hw) auditData = res.hw;
        else if (Array.isArray(res?.content)) {
          const txt = res.content.find(c => c.type === 'text')?.text;
          if (txt) {
            try { auditData = JSON.parse(txt); } catch { auditData = { error: txt }; }
            if (auditData.hw) auditData = auditData.hw;
          }
        }

        if (auditData.error) {
          auditResultsBox.innerHTML = `<div style="color:var(--color-danger); font-weight:700; margin-bottom:4px;">[ ✗ ERROR EN AUDITORÍA ]</div><div style="color:var(--color-text-dim);">${auditData.error}</div>`;
          return;
        }

        const isDet = auditData.deterministic !== false;
        const isReset = auditData.resetClean !== false;
        const isState = auditData.stateRoundtripOk !== false;
        const noNan = !auditData.hasNanOrInf;
        const isOverallPass = auditData.valid !== false && isDet && isReset && isState && noNan;

        auditResultsBox.innerHTML = `
          <div style="display:flex; justify-content:space-between; align-items:center; margin-bottom:8px; padding-bottom:6px; border-bottom:1px solid rgba(255,255,255,0.08);">
            <strong style="color:var(--color-text-main); font-size:11.5px;">${t('audiolab.stage1.auditReportHeader', 'CERTIFICACIÓN DE CALIDAD VST3')}</strong>
            <span class="badge ${isOverallPass ? 'badge-pass' : 'badge-danger'}" style="font-size:10px; font-weight:800;">
              ${isOverallPass ? '[ ✓ 100% DETERMINISTA ]' : '[ ! FALLO DE DETERMINISMO ]'}
            </span>
          </div>
          <div style="display:grid; grid-template-columns:1fr 1fr; gap:6px; font-family:var(--font-mono, monospace); font-size:10px;">
            <div>• Determinismo Bit a Bit: <strong style="color:${isDet ? 'var(--color-accent)' : 'var(--color-danger)'}">${isDet ? 'PASSED (0.0 diff)' : 'FAILED'}</strong></div>
            <div>• Reinicio Limpio (Buffers): <strong style="color:${isReset ? 'var(--color-accent)' : 'var(--color-danger)'}">${isReset ? 'PASSED' : 'FAILED'}</strong></div>
            <div>• Roundtrip de Estado (Save/Load): <strong style="color:${isState ? 'var(--color-accent)' : 'var(--color-danger)'}">${isState ? 'PASSED' : 'DRIFT'}</strong></div>
            <div>• Integridad Numérica (NaN/Inf): <strong style="color:${noNan ? 'var(--color-accent)' : 'var(--color-danger)'}">${noNan ? '0 NaNs (Clean)' : 'DETECTED'}</strong></div>
          </div>
          <div style="margin-top:6px; font-size:9.5px; color:var(--color-text-dim); display:flex; justify-content:space-between;">
            <span>Muestras: ${auditData.numSamples || '--'} @ ${auditData.sampleRate || 48000} Hz</span>
            <span>Pico: ${(auditData.peakDbfs != null ? auditData.peakDbfs.toFixed(1) : '-120.0')} dBFS • RMS: ${(auditData.rmsDbfs != null ? auditData.rmsDbfs.toFixed(1) : '-120.0')} dBFS</span>
          </div>
        `;
      } catch (err) {
        auditResultsBox.innerHTML = `<div style="color:var(--color-danger); font-weight:700;">[ ✗ ERROR AL INVOCAR AUDITORÍA ]</div><div style="color:var(--color-text-dim);">${err.message || err}</div>`;
      } finally {
        btnAuditVstLocked.disabled = false;
      }
    });
  }
}

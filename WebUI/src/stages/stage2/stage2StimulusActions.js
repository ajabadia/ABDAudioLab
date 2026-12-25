export function bindStage2StimulusModal(container, state) {
  const btnOpenStimulusModal = container.querySelector('#btnOpenStimulusModal');
  const modalOverlayStimulus = container.querySelector('#modalOverlayStimulus');
  const btnModalCloseStimulus = container.querySelector('#btnModalCloseStimulus');
  const btnModalCancelStimulus = container.querySelector('#btnModalCancelStimulus');
  const selStimulusType = container.querySelector('#selStimulusType');
  const selStimulusSr = container.querySelector('#selStimulusSr');
  const inputStimulusDur = container.querySelector('#inputStimulusDur');
  const selStimulusBits = container.querySelector('#selStimulusBits');
  const inputStimulusOut = container.querySelector('#inputStimulusOut');
  const stimulusResultBox = container.querySelector('#stimulusResultBox');
  const btnGenerateStimulusAction = container.querySelector('#btnGenerateStimulusAction');

  const openModal = () => { if (modalOverlayStimulus) modalOverlayStimulus.style.display = 'flex'; };
  const closeModal = () => { if (modalOverlayStimulus) modalOverlayStimulus.style.display = 'none'; };

  const updateFilename = () => {
    if (!selStimulusType || !selStimulusSr || !inputStimulusOut) return;
    const type = selStimulusType.value || 'farina_sweep';
    const sr = (Number(selStimulusSr.value) || 48000) / 1000;
    inputStimulusOut.value = `exports/stimulus_${type}_${sr}k.wav`;
  };

  if (btnOpenStimulusModal) btnOpenStimulusModal.addEventListener('click', openModal);
  if (btnModalCloseStimulus) btnModalCloseStimulus.addEventListener('click', closeModal);
  if (btnModalCancelStimulus) btnModalCancelStimulus.addEventListener('click', closeModal);
  if (selStimulusType) selStimulusType.addEventListener('change', updateFilename);
  if (selStimulusSr) selStimulusSr.addEventListener('change', updateFilename);

  if (btnGenerateStimulusAction) {
    btnGenerateStimulusAction.addEventListener('click', async () => {
      const type = selStimulusType?.value || 'farina_sweep';
      const sr = Number(selStimulusSr?.value) || 48000;
      const durSec = Number(inputStimulusDur?.value) || 4.0;
      const bits = selStimulusBits?.value || '32f';
      const outWav = (inputStimulusOut?.value || `exports/stimulus_${type}.wav`).trim();

      if (!outWav) {
        if (stimulusResultBox) {
          stimulusResultBox.style.display = 'block';
          stimulusResultBox.innerHTML = '<span style="color:var(--color-danger); font-weight:700;">Especifica una ruta de archivo WAV válida.</span>';
        }
        return;
      }

      btnGenerateStimulusAction.disabled = true;
      if (stimulusResultBox) {
        stimulusResultBox.style.display = 'block';
        stimulusResultBox.innerHTML = `
          <div style="display:flex; align-items:center; gap:8px; color:var(--color-accent);">
            <span>Sintetizando señal matemática (${type}, ${sr} Hz, ${durSec}s, ${bits})...</span>
          </div>
        `;
      }

      try {
        const adapter = state.guideAdapter || (window.app && window.app.guideAdapter) || window.labGuideAdapter;
        if (!adapter || typeof adapter.callMcpTool !== 'function') {
          throw new Error('Puente metrológico MCP no disponible.');
        }

        const res = await adapter.callMcpTool('audiolab_generate_stimulus', { type, outWav, sr, durSec, bits });
        let stimRes = res;
        if (res && res.hw) stimRes = res.hw;
        else if (res && res.content && Array.isArray(res.content)) {
          const txt = res.content.find(c => c.type === 'text')?.text;
          if (txt) {
            try { stimRes = JSON.parse(txt); } catch { stimRes = { error: txt }; }
            if (stimRes.hw) stimRes = stimRes.hw;
          }
        }

        if (stimRes.error) {
          stimulusResultBox.innerHTML = `
            <div style="color:var(--color-danger); font-weight:700;">[ ✗ ERROR AL GENERAR ESTÍMULO ]</div>
            <div style="color:var(--color-text-dim); margin-top:2px;">${stimRes.error}</div>
          `;
          return;
        }

        stimulusResultBox.innerHTML = `
          <div style="color:var(--color-accent); font-weight:700; margin-bottom:4px;">[ ✓ ESTÍMULO WAV GENERADO EXITOSAMENTE ]</div>
          <div style="font-family:var(--font-mono, monospace); font-size:10px; color:var(--color-text-main); line-height:1.5;">
            <div>• Archivo: <strong>${stimRes.outWav || outWav}</strong></div>
            <div>• Muestras: <strong>${(stimRes.numSamples || 0).toLocaleString()}</strong> @ ${stimRes.sampleRate || sr} Hz</div>
            <div>• Duración: <strong>${stimRes.durationSec || durSec} seg</strong> (${stimRes.bitsPerSample || bits} bits)</div>
            <div>• Nivel Pico: <strong>${(stimRes.peakDbfs != null ? stimRes.peakDbfs.toFixed(2) : '0.00')} dBFS</strong></div>
          </div>
        `;
      } catch (err) {
        if (stimulusResultBox) {
          stimulusResultBox.innerHTML = `
            <div style="color:var(--color-danger); font-weight:700;">[ ✗ ERROR DE EJECUCIÓN ]</div>
            <div style="color:var(--color-text-dim);">${err.message || err}</div>
          `;
        }
      } finally {
        btnGenerateStimulusAction.disabled = false;
      }
    });
  }
}

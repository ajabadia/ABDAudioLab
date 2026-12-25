/**
 * Binds Card 3A (Cabling Checklist) and Card 3B (Init Patch / Physical Knobs) handlers.
 */
export function bindCablingAndInitEvents(container, ctx, preflightState) {
  const { cablingSteps, isPlugin, target } = ctx;
  const checklistContainer = container.querySelector('#cablingChecklist');
  const badgeCabling = container.querySelector('#badgeCablingStatus');

  if (checklistContainer) {
    checklistContainer.querySelectorAll('.cabling-step-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const idx = parseInt(item.getAttribute('data-step-idx'), 10);
        const checkbox = item.querySelector('.cabling-step-checkbox');
        if (e.target !== checkbox) {
          checkbox.checked = !checkbox.checked;
        }
        cablingSteps[idx].done = checkbox.checked;
        item.classList.toggle('checked', checkbox.checked);

        const allDone = cablingSteps.every(s => s.done);
        if (badgeCabling) {
          badgeCabling.className = `badge ${allDone ? 'badge-accent' : 'badge-warning'} badge-xs`;
          badgeCabling.textContent = allDone ? 'CABLING VERIFIED' : 'CHECKLIST PENDING';
        }
      });
    });
  }

  const btnSendInit = container.querySelector('#btnSendInitPatch');
  const initFeedback = container.querySelector('#initPatchFeedback');
  const badgeInit = container.querySelector('#badgeInitStatus');

  if (btnSendInit) {
    btnSendInit.addEventListener('click', () => {
      btnSendInit.disabled = true;
      if (initFeedback) {
        initFeedback.textContent = isPlugin
          ? 'Resetting VST3 parameter state to default...'
          : 'Transmitting SysEx / MIDI CC ground state dump...';
      }

      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', {
          action: 'sendHardwareInitPatch',
          targetId: target?.id || 'target_synth'
        });
      }

      setTimeout(() => {
        btnSendInit.disabled = false;
        preflightState.initPatchApplied = true;
        if (initFeedback) {
          initFeedback.textContent = isPlugin
            ? '✓ VST3 default parameter state synchronized.'
            : '✓ Ground state patch successfully synchronized with synthesizer.';
        }
        if (badgeInit) {
          badgeInit.className = 'badge badge-accent badge-xs';
          badgeInit.textContent = isPlugin ? 'INIT APPLIED (VST)' : 'INIT APPLIED (SysEx)';
        }
      }, 500);
    });
  }

  const onInitPatchApplied = (e) => {
    preflightState.initPatchApplied = true;
    if (btnSendInit) btnSendInit.disabled = false;
    if (initFeedback) {
      initFeedback.textContent = (e && e.detail && e.detail.message)
        ? e.detail.message
        : (isPlugin ? '✓ VST3 default parameter state synchronized.' : '✓ Ground state patch successfully synchronized with synthesizer.');
    }
    if (badgeInit) {
      badgeInit.className = 'badge badge-accent badge-xs';
      badgeInit.textContent = isPlugin ? 'INIT APPLIED (VST)' : 'INIT APPLIED (SysEx)';
    }
  };
  window.addEventListener('hardwareInitPatchApplied', onInitPatchApplied);

  const btnConfirmKnobs = container.querySelector('#btnConfirmPhysicalKnobs');
  if (btnConfirmKnobs) {
    btnConfirmKnobs.addEventListener('click', () => {
      preflightState.initPatchApplied = true;
      btnConfirmKnobs.textContent = '✓ Physical Controls Verified';
      btnConfirmKnobs.className = 'btn btn-secondary btn-sm';
      if (badgeInit) {
        badgeInit.className = 'badge badge-accent badge-xs';
        badgeInit.textContent = 'CONTROLS ALIGNED';
      }
    });
  }
}

/**
 * Event listeners for the General tab of AiSettingsModal.
 */

export function setupGovernedPathListeners(ctx) {
  if (!ctx.modalEl || ctx.activeTab !== 'general') return;
  const backend = typeof window !== 'undefined' ? window.__JUCE__?.backend : null;

  ctx.modalEl.querySelector('#btn-change-workdir')?.addEventListener('click', () => {
    backend?.emitEvent('nativeEvent', { action: 'promptSetWorkingDirectory' });
  });

  ctx.modalEl.querySelector('#btn-open-workdir')?.addEventListener('click', () => {
    backend?.emitEvent('nativeEvent', { action: 'openWorkingDirectory' });
  });

  ctx.modalEl.querySelector('#btn-reset-workdir')?.addEventListener('click', () => {
    backend?.emitEvent('nativeEvent', { action: 'resetWorkingDirectory' });
  });

  ctx.modalEl.querySelectorAll('[data-open-folder]').forEach((btn) => {
    btn.addEventListener('click', () => {
      const folder = btn.getAttribute('data-open-folder');
      if (folder) {
        backend?.emitEvent('nativeEvent', { action: 'openDataFolder', folder });
      }
    });
  });

  ctx.modalEl.querySelector('#btn-open-shared-models')?.addEventListener('click', () => {
    backend?.emitEvent('nativeEvent', { action: 'openSharedModelsDirectory' });
  });

  ctx.modalEl.querySelector('#btn-goto-ai-models')?.addEventListener('click', () => {
    ctx.switchToTab('ai', 'local-models');
  });

  ctx.modalEl.querySelector('#btn-open-vst3-scan')?.addEventListener('click', () => {
    backend?.emitEvent('nativeEvent', { action: 'openPluginScan' });
  });
}

export function setupGeneralListeners(ctx) {
  if (!ctx.modalEl || ctx.activeTab !== 'general') return;

  const langRadios = ctx.modalEl.querySelectorAll('input[name="lab-lang"]');
  langRadios.forEach((lr) => {
    lr.addEventListener('change', () => {
      if (lr.checked && ctx.appContext && typeof ctx.appContext.setLanguage === 'function') {
        ctx.appContext.setLanguage(lr.value);
      }
    });
  });

  const themeRadios = ctx.modalEl.querySelectorAll('input[name="lab-theme"]');
  themeRadios.forEach((tr) => {
    tr.addEventListener('change', () => {
      if (tr.checked && ctx.appContext && typeof ctx.appContext.setTheme === 'function') {
        ctx.appContext.setTheme(tr.value);
      }
    });
  });

  setupGovernedPathListeners(ctx);
}

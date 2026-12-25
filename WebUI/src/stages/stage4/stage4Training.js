import { t } from '../../locales/i18nHelper.js';

export function bindStage4NeuralAndGreybox(container, isNativeHost) {
  const startBtn = container.querySelector('#startNeuralTrainBtn');
  const cancelBtn = container.querySelector('#cancelNeuralTrainBtn');
  const statusBadge = container.querySelector('#neuralTrainStatusBadge');
  const progressBox = container.querySelector('#neuralTrainProgressContainer');
  const progressBar = container.querySelector('#neuralTrainProgressBar');
  const progressText = container.querySelector('#neuralTrainProgressText');
  const metricsText = container.querySelector('#neuralTrainMetricsText');

  if (startBtn) {
    startBtn.addEventListener('click', () => {
      if (startBtn.disabled) return;
      if (isNativeHost && window.__JUCE__?.backend) {
        if (progressBox) progressBox.style.display = 'flex';
        if (metricsText) metricsText.textContent = 'Epoch 0/80';
        window.__JUCE__.backend.emitEvent('nativeEvent', {
          action: 'startLocalNeuralTraining',
          epochs: 80,
          modelType: 'rtneural_residual_16x16'
        });
      }
    });
  }

  if (cancelBtn) {
    cancelBtn.addEventListener('click', () => {
      if (isNativeHost) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'cancelLocalNeuralTraining' });
      }
    });
  }

  window.addEventListener('neuralTrainingStarted', () => {
    if (progressBox) progressBox.style.display = 'flex';
    if (startBtn) startBtn.style.display = 'none';
    if (cancelBtn) cancelBtn.style.display = 'inline-block';
    if (statusBadge) {
      statusBadge.textContent = t('audiolab.stage5Export.neuralTraining.statusTraining', 'ENTRENANDO');
      statusBadge.className = 'badge badge-accent badge-xs';
    }
  });

  window.addEventListener('neuralTrainingProgress', (e) => {
    const p = e.detail || {};
    if (progressBox) progressBox.style.display = 'flex';
    if (progressBar && p.progressPercent != null) progressBar.style.width = `${p.progressPercent}%`;
    if (progressText && p.message) progressText.textContent = p.message;
    if (metricsText) {
      const epStr = p.epoch != null ? `Epoch ${p.epoch}/${p.totalEpochs || 200}` : '';
      const esrStr = p.esrDb != null ? ` • ESR ${p.esrDb.toFixed(1)} dB` : '';
      metricsText.textContent = `${epStr}${esrStr}`;
    }
  });

  window.addEventListener('neuralTrainingComplete', (e) => {
    const c = e.detail || {};
    if (progressBar) progressBar.style.width = '100%';
    if (statusBadge) {
      statusBadge.textContent = t('audiolab.stage5Export.neuralTraining.statusCompleted', 'COMPLETADO');
      statusBadge.className = 'badge badge-accent badge-xs';
    }
    if (metricsText && c.holdoutEsrDb != null) {
      metricsText.textContent = `Holdout ESR ${Number(c.holdoutEsrDb).toFixed(2)} dB`;
    }
    if (progressText) {
      progressText.textContent = c.message || t('audiolab.stage5Export.neuralTraining.completeMsg', 'Modelo RTNeural entrenado y sellado exitosamente.');
    }
    if (startBtn) startBtn.style.display = 'inline-block';
    if (cancelBtn) cancelBtn.style.display = 'none';
  });

  window.addEventListener('neuralTrainingError', (e) => {
    const err = e.detail || {};
    if (statusBadge) {
      statusBadge.textContent = t('audiolab.stage5Export.neuralTraining.statusError', 'ERROR');
      statusBadge.className = 'badge badge-warning badge-xs';
    }
    if (progressText) {
      progressText.textContent = err.error || err.message || t('audiolab.stage5Export.neuralTraining.failedMsg', 'Fallo durante el entrenamiento.');
    }
    if (startBtn) startBtn.style.display = 'inline-block';
    if (cancelBtn) cancelBtn.style.display = 'none';
  });

  window.addEventListener('neuralTrainingCancelled', () => {
    if (statusBadge) {
      statusBadge.textContent = t('audiolab.stage5Export.neuralTraining.statusCancelled', 'CANCELADO');
      statusBadge.className = 'badge badge-outline badge-xs';
    }
    if (startBtn) startBtn.style.display = 'inline-block';
    if (cancelBtn) cancelBtn.style.display = 'none';
  });

  const btnFitGreybox = container.querySelector('#btnFitGreybox');
  const greyboxContainer = container.querySelector('#greyboxSnippetContainer');
  const greyboxBadge = container.querySelector('#greyboxFitBadge');

  if (btnFitGreybox && greyboxContainer) {
    btnFitGreybox.addEventListener('click', () => {
      greyboxContainer.style.display = 'block';
      if (isNativeHost) {
        greyboxContainer.textContent = t('audiolab.stage5Export.greybox.fittingMsg', '// Ajustando ley analitica fisica sobre la respuesta medida...');
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'fitGreyBoxLaws' });
      } else {
        if (greyboxBadge) greyboxBadge.textContent = 'SOLO DESKTOP';
        greyboxContainer.textContent = '// El ajuste de leyes fisicas requiere ABDAudioLab Desktop con una curva medida.';
      }
    });
  }

  window.addEventListener('greyBoxFitResult', (e) => {
    const res = e.detail || {};
    if (!greyboxContainer) return;
    greyboxContainer.style.display = 'block';
    if (res.self_test === 'passed') {
      if (greyboxBadge) greyboxBadge.textContent = 'SIN CURVA EN DISCO';
      greyboxContainer.textContent = '// Sin curva medida guardada en disco aun. Completa una medicion en el Paso 4 antes de ajustar ecuaciones fisicas.';
    } else if (res.best_fit || res.fit) {
      const bf = res.best_fit || res.fit;
      if (greyboxBadge) greyboxBadge.textContent = `R² = ${bf.r_squared.toFixed(4)} (${bf.law})`;
      const lawMsg = t('audiolab.stage5Export.greybox.lawFitted', '// Ley fisica: {law} (R² = {r2})')
        .replace('{law}', bf.law)
        .replace('{r2}', bf.r_squared.toFixed(4));
      greyboxContainer.textContent = `${lawMsg}\n${bf.cpp_snippet}`;
    } else {
      greyboxContainer.textContent = `// ${res.message || t('audiolab.stage5Export.greybox.fallbackFitFailed', 'No se pudieron ajustar coeficientes analiticos.')}`;
    }
  });
}

/**
 * DOM event binding for OperatorStepModal.
 */

export function bindOperatorModalEvents(modal) {
  const card = modal.card;
  if (!card) return;

  const btnClose = card.querySelector('#btnOpClose');
  if (btnClose) btnClose.addEventListener('click', () => modal.close());

  const btnDone = card.querySelector('#btnOpDone');
  if (btnDone) btnDone.addEventListener('click', () => modal.close());

  const btnReset = card.querySelector('#btnOpReset');
  if (btnReset) {
    btnReset.addEventListener('click', () => {
      if (btnReset.disabled) return;
      if (typeof modal.onResetPoint === 'function') {
        modal.onResetPoint(modal.currentData.currentStep - 1);
      }
    });
  }

  const btnInvalidate = card.querySelector('#btnOpInvalidate');
  if (btnInvalidate) {
    btnInvalidate.addEventListener('click', () => {
      if (btnInvalidate.disabled) return;
      if (typeof modal.onInvalidatePoint === 'function') {
        modal.onInvalidatePoint(modal.currentData.currentStep - 1);
      }
    });
  }

  const btnPlayTake = card.querySelector('#btnOpPlayTake');
  if (btnPlayTake) {
    btnPlayTake.addEventListener('click', () => {
      if (btnPlayTake.disabled) return;
      const testIdx = typeof modal.currentData.testIndex === 'number' ? modal.currentData.testIndex : 0;
      const ptIdx = modal.currentData.currentStep - 1;
      btnPlayTake.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="display:inline-block; vertical-align:middle; margin-right:4px;"><rect x="6" y="4" width="4" height="16"/><rect x="14" y="4" width="4" height="16"/></svg> Playing...`;
      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', {
          action: 'playTakeAudio',
          testIndex: testIdx,
          pointIndex: ptIdx
        });
      }
      setTimeout(() => {
        if (btnPlayTake) {
          btnPlayTake.innerHTML = `<svg width="12" height="12" viewBox="0 0 24 24" fill="currentColor" style="display:inline-block; vertical-align:middle; margin-right:4px;"><polygon points="5 3 19 12 5 21 5 3"/></svg> Play Take`;
        }
      }, 3000);
    });
  }

  card.querySelectorAll('[data-modal-point-idx]').forEach(pill => {
    pill.addEventListener('click', (e) => {
      e.stopPropagation();
      const ptIdx = parseInt(pill.getAttribute('data-modal-point-idx'), 10);
      if (!isNaN(ptIdx) && typeof modal.onNavigatePoint === 'function') {
        modal.onNavigatePoint(ptIdx);
      }
    });
  });

  const cardsMount = card.querySelector('#operatorCardsMount');
  if (cardsMount) {
    cardsMount.querySelectorAll('[data-param-card-idx]').forEach(el => {
      el.addEventListener('click', () => {
        modal.selectedParamIndex = parseInt(el.getAttribute('data-param-card-idx'), 10) || 0;
        modal.render();
      });
    });
  }

  const btnAccept = card.querySelector('#btnOpAccept');
  if (btnAccept) {
    btnAccept.addEventListener('click', () => {
      if (!modal.isMeasuring) modal.triggerAccept();
    });
  }

  const btnRepeat = card.querySelector('#btnOpRepeat');
  if (btnRepeat) {
    btnRepeat.addEventListener('click', () => {
      if (!modal.isMeasuring && typeof modal.onRepeat === 'function') {
        modal.setMeasuring(true);
        modal.onRepeat();
      }
    });
  }

  const btnAuto = card.querySelector('#btnOpAutoRun');
  if (btnAuto) {
    btnAuto.addEventListener('click', () => {
      if (!modal.isMeasuring && typeof modal.onAutoRun === 'function') {
        modal.onAutoRun();
      }
    });
  }

  const btnCancel = card.querySelector('#btnOpCancel');
  if (btnCancel) {
    btnCancel.addEventListener('click', () => modal.triggerCancel());
  }

  const btnPause = card.querySelector('#btnOpPause');
  if (btnPause) {
    btnPause.addEventListener('click', () => {
      modal.isPaused = !modal.isPaused;
      if (modal.isPaused && typeof modal.onPause === 'function') {
        modal.onPause();
      } else if (!modal.isPaused && typeof modal.onResume === 'function') {
        modal.onResume();
      }
      modal.render();
    });
  }

  const btnReMeasure = card.querySelector('#btnOpReMeasure');
  if (btnReMeasure) {
    btnReMeasure.addEventListener('click', () => {
      if (typeof modal.onReMeasure === 'function') {
        modal.onReMeasure(modal.currentData.currentStep - 1);
      }
    });
  }
}

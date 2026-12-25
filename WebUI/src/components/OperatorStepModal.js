/**
 * OperatorStepModal.js
 * Faithful JavaScript mirror of C++ native:
 * - src/gui/OperatorStepModalDialog.h
 * - src/gui/OperatorStepModalDialog.cpp
 * - src/gui/OperatorCardsContainerComponent.h
 * - src/gui/OperatorCardsContainerComponent.cpp
 *
 * Strict specifications:
 * - Zero emojis (clean SVGs, semantic badges and typography).
 * - Exact vector fidelity for Knob, Slider, JackPort, Button, and Switch.
 * - Interactive controls guidance for manual hardware profiling (pedals, manual synths).
 * - Direct keyboard shortcut [Space] for step confirmation.
 * - Continuous zero-flicker updating during multi-step acquisition.
 * - Live real-time response mini-plotter and telemetry meters.
 * - Supports both active measurement and single-point inspection.
 */

import { calculateParamSteps } from './operatorModal/operatorStepMath.js';
import { buildOperatorModalHtml } from './operatorModal/operatorStepModalHtml.js';
import { bindOperatorModalEvents } from './operatorModal/operatorStepEvents.js';

export class OperatorStepModal {
  constructor(options = {}) {
    this.options = options;
    this.onAccept = options.onAccept || null;
    this.onRepeat = options.onRepeat || null;
    this.onStepBack = options.onStepBack || null;
    this.onStepForward = options.onStepForward || null;
    this.onNavigatePoint = options.onNavigatePoint || null;
    this.onCancel = options.onCancel || null;
    this.onPause = options.onPause || null;
    this.onResume = options.onResume || null;
    this.onReMeasure = options.onReMeasure || null;
    this.onResetPoint = options.onResetPoint || null;
    this.onInvalidatePoint = options.onInvalidatePoint || null;
    this.onAutoRun = options.onAutoRun || null;
    this.isManual = typeof options.isManual === 'boolean' ? options.isManual : true;
    this.isInspectOnly = !!options.isInspectOnly;
    this.isMeasuring = false;
    this.isPaused = !!options.isPaused;
    this.isCollapsed = false;
    this.selectedParamIndex = 0;
    this.overlay = null;
    this.card = null;
    this.keyListener = null;

    this.currentData = {
      testTitle: options.testTitle || 'Measurement Step',
      typologyId: options.typologyId || 'pedal_overdrive_distortion',
      currentStep: options.currentStep || 1,
      totalSteps: options.totalSteps || 1,
      posPct: typeof options.posPct === 'number' ? options.posPct : 0,
      controls: options.controls || [],
      promptMessage: options.promptMessage || '',
      historyPoints: options.historyPoints || [],
      pointsList: options.pointsList || [],
      telemetry: options.telemetry || { peakDbfs: -18.2, rmsDbfs: -23.5, snrDb: 98.4 }
    };

    this.init();
  }

  init() {
    this.overlay = document.createElement('div');
    this.overlay.className = 'operator-modal-overlay';

    this.card = document.createElement('div');
    this.card.className = 'operator-modal-card';

    this.overlay.appendChild(this.card);
    document.body.appendChild(this.overlay);

    this.overlay.addEventListener('click', (e) => {
      if (e.target === this.overlay) this.triggerCancel();
    });

    this.keyListener = (e) => {
      const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
      if (tag === 'input' || tag === 'textarea' || tag === 'select') return;

      if (e.code === 'Space' || e.key === ' ') {
        e.preventDefault();
        e.stopPropagation();
        if (!this.isMeasuring && this.isManual && !this.isInspectOnly && !this.isPaused) {
          this.triggerAccept();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        this.triggerCancel();
      } else if (e.key === 'ArrowLeft') {
        if (this.isInspectOnly && typeof this.onStepBack === 'function' && this.currentData.currentStep > 1) {
          e.preventDefault();
          this.onStepBack();
        }
      } else if (e.key === 'ArrowRight') {
        if (this.isInspectOnly && typeof this.onStepForward === 'function' && this.currentData.currentStep < this.currentData.totalSteps) {
          e.preventDefault();
          this.onStepForward();
        }
      }
    };
    window.addEventListener('keydown', this.keyListener, true);

    this.render();
    requestAnimationFrame(() => {
      if (this.overlay) this.overlay.style.opacity = '1';
      if (this.card) this.card.style.transform = 'scale(1) translateY(0)';
    });
  }

  calculateParamSteps(controls, currentStep, totalSteps, posPct) {
    return calculateParamSteps(controls, currentStep, totalSteps, posPct);
  }

  render() {
    if (!this.card) return;
    this.card.innerHTML = buildOperatorModalHtml(this);
    this.bindEvents();
  }

  bindEvents() {
    bindOperatorModalEvents(this);
  }

  triggerAccept() {
    this.setMeasuring(true);
    if (typeof this.onAccept === 'function') {
      this.onAccept();
    }
  }

  triggerCancel() {
    if (typeof this.onCancel === 'function') {
      this.onCancel();
    }
    this.close();
  }

  setMeasuring(isMeasuring) {
    this.isMeasuring = isMeasuring;
    const btnAccept = this.card ? this.card.querySelector('#btnOpAccept') : null;
    const btnRepeat = this.card ? this.card.querySelector('#btnOpRepeat') : null;
    if (btnAccept) {
      btnAccept.disabled = isMeasuring;
      btnAccept.textContent = isMeasuring ? 'Measuring Audio...' : `Measure Step #${this.currentData.currentStep} [Space] →`;
    }
    if (btnRepeat) btnRepeat.disabled = isMeasuring;
  }

  updateStep(data) {
    this.currentData = { ...this.currentData, ...data };
    this.isMeasuring = false;
    this.render();
  }

  close() {
    if (this.keyListener) {
      window.removeEventListener('keydown', this.keyListener, true);
      this.keyListener = null;
    }
    if (this.overlay) {
      if (this.overlay.parentNode) {
        this.overlay.parentNode.removeChild(this.overlay);
      }
      this.overlay = null;
      this.card = null;
    }
    if (typeof this.options?.onClose === 'function') {
      this.options.onClose();
    }
  }
}

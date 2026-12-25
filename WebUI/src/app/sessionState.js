import { t } from '../locales/i18nHelper.js';
import { showModalConfirm } from '../components/SoundIdModal.js';

export const sessionStateMethods = {
  resetSessionState() {
    this.selectedTarget = null;
    this.target = null;
    if (this.currentSnapshot) {
      this.currentSnapshot.target = null;
      this.currentSnapshot.evaluation = null;
      this.currentSnapshot.sessionStatus = 'TargetSelection';
    }
    this.activePlugin = null;
    this.currentData = null;
    this.currentCalibrationMetrics = null;
    this.activeTargetImage = null;
    window.__ABDAudioLab_suiteQueue__ = null;
    window.__ABDAudioLab_suiteTargetId__ = null;
    window.__ABDAudioLab_activeTestIndex__ = 1;
    window.__ABDAudioLab_selectedObjective__ = null;
    window.__ABDAudioLab_signalPathVerified__ = false;
    this.updateSessionSummary();
    this.updateStepperUi();
  },

  isTargetConfirmed() {
    return !!(this.selectedTarget && this.selectedTarget.isLocked === true);
  },

  isStepCompleted(stageNum) {
    if (stageNum === 1) return this.isTargetConfirmed();
    if (stageNum === 2) {
      if (this.selectedTarget && this.selectedTarget.isPlugin) return true;
      return !!(this.currentCalibrationMetrics && (
        this.currentCalibrationMetrics.isCalibrated ||
        (typeof this.currentCalibrationMetrics.latencySamples === 'number' && this.currentCalibrationMetrics.latencySamples >= 0) ||
        (typeof this.currentCalibrationMetrics.measuredLatencyMs === 'number' && this.currentCalibrationMetrics.measuredLatencyMs >= 0)
      ));
    }
    if (stageNum === 3) {
      if (this.selectedTarget && this.selectedTarget.isPlugin) return true;
      return !!window.__ABDAudioLab_signalPathVerified__;
    }
    if (stageNum === 4) {
      if (this.currentData && this.currentData.hasEvaluation) return true;
      if (!window.__ABDAudioLab_suiteQueue__ || window.__ABDAudioLab_suiteQueue__.length === 0) return false;
      const nonSkipped = window.__ABDAudioLab_suiteQueue__.filter(test => !test.isSkipped);
      return nonSkipped.length > 0 && nonSkipped.some(test =>
        test.status === 'COMPLETED' || (test.points && test.points.length > 0 && test.points.every(p => p.status === 'COMPLETED'))
      );
    }
    if (stageNum === 5) return !!(this.currentData && this.currentData.hasEvaluation);
    return false;
  },

  isStepAccessible(stageNum) {
    if (stageNum === 1) return true;
    if (stageNum === 2) return this.isTargetConfirmed();
    if (stageNum === 3) return this.isTargetConfirmed() && this.isStepCompleted(2);
    if (stageNum === 4) return this.isTargetConfirmed() && this.isStepCompleted(3);
    if (stageNum === 5) return this.isTargetConfirmed() && (this.isStepCompleted(4) || (this.currentData && this.currentData.hasEvaluation));
    return false;
  },

  async newSession() {
    const confirmed = await showModalConfirm({
      title: t('audiolab.dialogs.newSessionTitle', 'Nueva Sesión de Perfilado'),
      message: t('audiolab.dialogs.newSessionMsg', '¿Estás seguro de que deseas iniciar una nueva sesión? Cualquier medición y configuración no guardada se restablecerá.'),
      type: 'warning',
      confirmText: t('audiolab.dialogs.newSessionConfirm', 'Iniciar Nueva Sesión'),
      cancelText: t('audiolab.dialogs.cancelBtn', 'Cancelar')
    });
    if (confirmed) {
      if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'newSession' });
      }
      this.resetSessionState();
      this.navigateToStage(1);
    }
  },

  loadSession() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'loadSession' });
    }
  },

  loadPredefinedFixture(fixtureFileName) {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'loadPredefinedFixture', fixtureFileName });
    } else {
      this.loadMockFixture(fixtureFileName);
    }
  },

  saveSession() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'saveSession' });
    }
  },

  saveSessionAs() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'saveSessionAs' });
    }
  }
};

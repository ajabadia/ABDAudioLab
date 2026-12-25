import { t } from '../locales/i18nHelper.js';
import { resolveThemeImage, getTargetImageByIdOrName, getThemeVstImage } from '../stages/stage1_target.js';
import { getAudioInterfaceImage, getThemeAudioInterfaceImage } from '../stages/stage2_calibration.js';

export const stepperAndSidebarMethods = {
  getChevronLeftSvg() {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="15 18 9 12 15 6"></polyline></svg>';
  },

  getChevronRightSvg() {
    return '<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="9 18 15 12 9 6"></polyline></svg>';
  },

  getStepCheckmarkSvg() {
    return '<svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="3" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><polyline points="20 6 9 17 4 12"></polyline></svg>';
  },

  getStepLockSvg() {
    return '<svg width="11" height="11" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round" style="display:block;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>';
  },

  getStepIconHtml(stage) {
    if (this.isStepCompleted(stage)) return this.getStepCheckmarkSvg();
    if (!this.isStepAccessible(stage)) return this.getStepLockSvg();
    return `${stage}`;
  },

  getStepClasses(stage) {
    const classes = ['stepper-item'];
    if (this.isStepCompleted(stage)) classes.push('completed');
    if (stage === this.currentStage) classes.push('active');
    else if (!this.isStepAccessible(stage)) classes.push('locked');
    return classes.join(' ');
  },

  getStepTooltip(stage) {
    const stageTitles = {
      1: t('audiolab.steps.step1', '1. Dispositivo y Conexiones'),
      2: t('audiolab.steps.step2', '2. Calibración de Interfaz'),
      3: t('audiolab.steps.step3', '3. Conexión y Verificación'),
      4: t('audiolab.steps.step4', '4. Adquisición de Medidas'),
      5: t('audiolab.steps.step5', '5. Resultados y Exportación')
    };
    const baseTitle = stageTitles[stage] || `Paso ${stage}`;
    if (!this.isStepAccessible(stage)) {
      let lockReason = t('audiolab.readiness.notReady', 'Completa los pasos previos requeridos.');
      if (stage === 2) lockReason = t('audiolab.stage1.confirmAndLock', 'Confirma y bloquea el dispositivo en el Paso 1.');
      else if (stage === 3) lockReason = t('audiolab.stage2.title', 'Completa la calibración de la interfaz en el Paso 2.');
      else if (stage === 4) lockReason = t('audiolab.stage3Preflight.title', 'Verifica el cableado y señal en el Paso 3.');
      else if (stage === 5) lockReason = t('audiolab.stage4Acquisition.title', 'Completa las medidas de adquisición en el Paso 4.');
      return `${baseTitle} (${t('audiolab.stepper.lockedBadge', 'Bloqueado')}: ${lockReason})`;
    }
    return this.isStepCompleted(stage) ? `${baseTitle} (OK)` : baseTitle;
  },

  notifyStepLockedReason(stageNum) {
    if (stageNum === 2 && !this.isTargetConfirmed()) {
      this.showToast(t('audiolab.toasts.step2Locked', 'Paso 2 bloqueado: Confirma y bloquea el dispositivo en el Paso 1 antes de continuar.'), 'warning');
    } else if (stageNum === 3 && !this.isStepCompleted(2)) {
      this.showToast(t('audiolab.toasts.step3Locked', 'Paso 3 bloqueado: Completa la calibración de interfaz (Paso 2) antes de continuar.'), 'warning');
    } else if (stageNum === 4 && !this.isStepCompleted(3)) {
      this.showToast(t('audiolab.toasts.step4Locked', 'Paso 4 bloqueado: Verifica la ruta de señal en el Paso 3 antes de iniciar la adquisición.'), 'warning');
    } else if (stageNum === 5 && !this.isStepCompleted(4)) {
      this.showToast(t('audiolab.toasts.step5Locked', 'Paso 5 bloqueado: Realiza las medidas del Paso 4 para generar el informe.'), 'warning');
    } else {
      this.showToast(t('audiolab.toasts.stepGenericLocked', `Paso ${stageNum} bloqueado: Completa los pasos previos requeridos.`), 'warning');
    }
  },

  toggleSidebar() {
    this.isSidebarCollapsed = !this.isSidebarCollapsed;
    const sidebar = document.getElementById('workflowSidebar');
    const btn = document.getElementById('sidebarCollapseBtn');
    if (sidebar) sidebar.classList.toggle('collapsed', this.isSidebarCollapsed);
    if (btn) {
      btn.innerHTML = this.isSidebarCollapsed ? this.getChevronRightSvg() : this.getChevronLeftSvg();
      btn.title = this.isSidebarCollapsed ? 'Expandir Workflow' : 'Colapsar Workflow';
    }
    try { localStorage.setItem('abdaudiolab_sidebar_collapsed', String(this.isSidebarCollapsed)); } catch (_) {}
  },

  resolveActiveTargetImage() {
    let targetImgSrc = '';
    const isGeneric = (src) => !src || src.includes('generic-vst3') || src.includes('vst3_');

    if (this.selectedTarget?.image && !isGeneric(this.selectedTarget.image)) targetImgSrc = this.selectedTarget.image;
    else if (this.currentSnapshot?.target?.image && !isGeneric(this.currentSnapshot.target.image)) targetImgSrc = this.currentSnapshot.target.image;

    const targetName = this.selectedTarget?.name || this.currentSnapshot?.target?.targetName ||
      this.currentSnapshot?.summary?.hardwareName || this.activePlugin?.name || this.activePlugin?.fileName || '';
    const isPluginTarget = !!(this.selectedTarget?.isPlugin || this.activePlugin != null || this.currentSnapshot?.target?.kind === 1);

    if (isPluginTarget && isGeneric(targetImgSrc)) {
      if (Array.isArray(this.availablePlugins) && targetName) {
        const found = this.availablePlugins.find(p =>
          (p.name && p.name.toLowerCase() === targetName.toLowerCase()) ||
          (p.fileOrIdentifier && p.fileOrIdentifier.toLowerCase().includes(targetName.toLowerCase()))
        );
        if (found && found.snapshotUrl) targetImgSrc = found.snapshotUrl;
      }
      if (isGeneric(targetImgSrc)) {
        try {
          const covers = JSON.parse(localStorage.getItem('abdaudiolab_vst_covers') || '{}');
          if (targetName && covers[targetName]) targetImgSrc = covers[targetName];
        } catch (_) {}
      }
    }

    if (!targetImgSrc || isGeneric(targetImgSrc)) {
      const snapTargetId = this.currentSnapshot?.target?.targetId || '';
      const fallbackSrc = getTargetImageByIdOrName(snapTargetId, targetName);
      if (fallbackSrc) targetImgSrc = fallbackSrc;
    }
    if (!targetImgSrc && isPluginTarget) targetImgSrc = getThemeVstImage();
    return targetImgSrc ? resolveThemeImage(targetImgSrc) : '';
  },

  resolveActiveAudioDeviceImage() {
    const devName = this.currentAudioDevice?.deviceName || 'Speakers (Realtek(R) Audio)';
    return getAudioInterfaceImage(devName);
  },

  syncDeviceImages() {
    this.activeTargetImage = this.resolveActiveTargetImage();
    this.activeAudioDeviceImage = this.resolveActiveAudioDeviceImage();

    const syncTargetThumb = (imgId, fbId, fbDisplay) => {
      const img = document.getElementById(imgId);
      const fb = document.getElementById(fbId);
      if (!img || !fb) return;
      if (this.activeTargetImage) {
        img.src = this.activeTargetImage;
        img.style.display = 'block';
        fb.style.display = 'none';
        img.onerror = () => { img.style.display = 'none'; fb.style.display = fbDisplay; };
      } else {
        img.style.display = 'none';
        fb.style.display = fbDisplay;
      }
    };

    syncTargetThumb('summaryTargetDeviceImg', 'summaryTargetDeviceFallback', 'inline-block');
    syncTargetThumb('navTargetDeviceImg', 'navTargetDeviceFallback', 'inline-block');

    const audioDevImg = document.getElementById('summaryAudioDeviceImg');
    const audioDevFallback = document.getElementById('summaryAudioDeviceFallback');
    if (audioDevImg) {
      if (this.activeAudioDeviceImage) {
        audioDevImg.src = this.activeAudioDeviceImage;
        audioDevImg.style.display = 'block';
        if (audioDevFallback) audioDevFallback.style.display = 'none';
        audioDevImg.onerror = () => {
          const fallbackSrc = getThemeAudioInterfaceImage();
          if (audioDevImg.src !== fallbackSrc && !audioDevImg.src.endsWith(fallbackSrc)) {
            audioDevImg.src = fallbackSrc;
          } else {
            audioDevImg.style.display = 'none';
            if (audioDevFallback) audioDevFallback.style.display = 'inline-flex';
          }
        };
      } else {
        audioDevImg.style.display = 'none';
        if (audioDevFallback) audioDevFallback.style.display = 'inline-flex';
      }
    }
  }
};

import { t } from '../locales/i18nHelper.js';
import { showModalAlert, showModalConfirm } from '../components/SoundIdModal.js';
import { openUniversalABComparatorModal } from '../components/UniversalABComparatorModal.js';

export const nativeActionsMethods = {
  async openDataFolder(folder) {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openDataFolder', folder });
    } else {
      await showModalAlert({
        title: t('audiolab.dialogs.openDataFolderTitle', 'Abrir Carpeta de Datos'),
        message: `${t('audiolab.dialogs.folderLabel', 'Carpeta')}: ${folder}\n${t('audiolab.dialogs.openDataFolderMsg', 'Esta función requiere la aplicación de escritorio nativa ABDAudioLab para mostrar directorios del sistema.')}`,
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
    }
  },

  async exitApplication() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'exitApplication' });
    } else {
      const shouldExit = await showModalConfirm({
        title: t('audiolab.dialogs.exitTitle', 'Salir de ABDAudioLab'),
        message: t('audiolab.dialogs.exitMessage', '¿Estás seguro de que deseas salir de la aplicación? Asegúrate de que tu sesión actual esté guardada.'),
        type: 'warning',
        confirmText: t('audiolab.dialogs.exitConfirm', 'Salir de la Aplicación'),
        cancelText: t('audiolab.dialogs.cancelBtn', 'Cancelar')
      });
      if (shouldExit) window.close();
    }
  },

  async toggleScopeWindow() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'toggleScopeWindow' });
    } else {
      await showModalAlert({
        title: t('audiolab.dialogs.scopeTitle', 'Osciloscopio de Alta Velocidad'),
        message: t('audiolab.dialogs.scopeMsg', 'En modo nativo, abre la ventana independiente del osciloscopio multicanal con visualización de formas de onda en tiempo real.'),
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
    }
  },

  async setWorkingDirectory() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'setWorkingDirectory' });
    } else {
      await showModalAlert({
        title: t('audiolab.dialogs.setWorkDirTitle', 'Establecer Directorio de Trabajo'),
        message: t('audiolab.dialogs.setWorkDirMsg', 'Ejecuta dentro de la aplicación de escritorio nativa ABDAudioLab para seleccionar el directorio de trabajo del sistema.'),
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
    }
  },

  async openWorkingDirectory() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openWorkingDirectory' });
    } else {
      await showModalAlert({
        title: t('audiolab.dialogs.openWorkDirTitle', 'Abrir Directorio de Trabajo'),
        message: t('audiolab.dialogs.openWorkDirMsg', 'Ejecuta dentro de la aplicación de escritorio nativa ABDAudioLab para abrir la carpeta de trabajo en el Explorador.'),
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
    }
  },

  async openPluginScan() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openPluginScan' });
    } else {
      await showModalAlert({
        title: t('audiolab.dialogs.scanPluginsTitle', 'Escanear Plugins VST3'),
        message: t('audiolab.dialogs.scanPluginsMsg', 'Ejecuta dentro de la aplicación de escritorio nativa ABDAudioLab para detectar instrumentos y efectos VST3 instalados.'),
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
    }
  },

  async openFairLnlViewer() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openFairLnlViewer' });
    } else {
      await showModalAlert({
        title: t('audiolab.dialogs.fairViewerTitle', 'Visor de Mediciones FAIR / LNL'),
        message: t('audiolab.dialogs.fairViewerMsg', 'El visor nativo de contenedores de medición requiere una sesión de escritorio activa de ABDAudioLab.'),
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
    }
  },

  openUniversalABComparator() {
    openUniversalABComparatorModal({
      snapshot: this.currentSnapshot,
      availablePlugins: this.availablePlugins || window.__availablePlugins__ || [],
      audioDevice: this.currentAudioDevice || window.__audioDeviceState__ || null,
      localLlmClient: this.localLlmClient,
      cloudByokClient: this.cloudByokClient,
      navigateToStage: (stage) => this.navigateToStage(stage),
      loadPlugin: (p) => this.loadPlugin(p),
      openPluginGui: (info) => {
        if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
          window.__JUCE__.backend.emitEvent('nativeEvent', {
            action: 'openPluginGui',
            fileOrIdentifier: info?.fileOrIdentifier || '',
            name: info?.name || ''
          });
        }
      }
    });
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openUniversalABComparator' });
    }
  },

  async openMultiContainerComparator() {
    this.openUniversalABComparator();
  },

  showToast(message, type = 'info') {
    let toast = document.getElementById('audioLabToast');
    if (!toast) {
      toast = document.createElement('div');
      toast.id = 'audioLabToast';
      toast.style.cssText = 'position:fixed; bottom:24px; left:50%; transform:translateX(-50%); background:var(--color-panel-surface-elevated); color:var(--color-text-main); border:1px solid var(--color-accent); border-radius:8px; padding:10px 20px; font-size:12px; font-weight:600; box-shadow:0 8px 24px rgba(0,0,0,0.5); z-index:999999; display:flex; align-items:center; gap:8px; opacity:0; transition:all 0.25s ease; pointer-events:none;';
      document.body.appendChild(toast);
    }
    const icon = type === 'error' ? '[!]' : '[OK]';
    toast.innerHTML = `<span style="color:var(--color-accent); font-weight:700; font-family:var(--font-mono, monospace);">${icon}</span> <span>${message}</span>`;
    toast.style.opacity = '1';
    toast.style.transform = 'translateX(-50%) translateY(0)';
    setTimeout(() => {
      toast.style.opacity = '0';
      toast.style.transform = 'translateX(-50%) translateY(10px)';
    }, 3500);
  },

  async openAudioSettings() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openAudioSettings' });
    } else {
      await showModalAlert({
        title: t('audiolab.dialogs.audioConfigTitle', 'Configuración de Audio y MIDI'),
        message: t('audiolab.dialogs.audioConfigMsg', 'Esta función abre el diálogo nativo de configuración de búfer y dispositivo de audio al ejecutar dentro de la aplicación de escritorio.'),
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
    }
  },

  async autoDetectHardware() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'autoDetectHardware' });
    } else {
      console.log('[AutoDetect] Physical MIDI / USB hardware inquiry requires the running ABDAudioLab desktop session.');
      await showModalAlert({
        title: t('audiolab.dialogs.autoDetectTitle', 'Detección Automática de Hardware'),
        message: t('audiolab.dialogs.autoDetectMsg', 'Consulta interfaces MIDI físicas conectadas mediante SysEx identity inquiry. Ejecuta dentro de la aplicación nativa para escanear puertos.'),
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
      window.dispatchEvent(new CustomEvent('hardwareDetected', { detail: {} }));
    }
  }
};

import { t } from '../locales/i18nHelper.js';
import { showModalAlert } from '../components/SoundIdModal.js';

export const pluginAndToolsMethods = {
  loadPluginFromFile() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'loadPluginFromFile' });
    }
  },

  loadPlugin(plugin) {
    if (!plugin) return;
    if (this.isLoadingPlugin) {
      console.warn('[WebUI] loadPlugin ignorado: ya hay una carga en progreso.');
      return;
    }
    const targetFile = plugin.fileOrIdentifier || '';
    const targetName = plugin.name || '';
    if (this.activePlugin && (
      (this.activePlugin.filePath && targetFile && this.activePlugin.filePath.toLowerCase() === targetFile.toLowerCase()) ||
      (this.activePlugin.name && targetName && this.activePlugin.name.toLowerCase() === targetName.toLowerCase())
    )) {
      console.log('[WebUI] Plugin ya está activo actualmente:', targetName);
      return;
    }

    this.isLoadingPlugin = true;
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'loadPlugin',
        fileOrIdentifier: targetFile,
        name: targetName
      });
      this.showToast(`Cargando plugin: ${targetName || 'VST3'}...`);
    } else {
      this.isLoadingPlugin = false;
    }
  },

  openPluginGui() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openPluginGui' });
    }
  },

  closePluginGui() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'closePluginGui' });
    }
  },

  unloadPlugin() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'unloadPlugin' });
    }
  },

  captureVstImage() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'capturePluginSnapshot',
        pluginId: this.activePlugin ? (this.activePlugin.pluginId || this.activePlugin.name) : 'vst3_plugin'
      });
      this.showToast('VST GUI screenshot request sent to host');
    } else {
      this.showToast('VST GUI screenshot captured to user images library');
    }
  },

  async exportProductionPackage() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'exportProductionPackage' });
    } else {
      await showModalAlert({
        title: t('audiolab.dialogs.exportPackageTitle', 'Exportar Paquete de Producción'),
        message: t('audiolab.dialogs.exportPackageMsg', 'En modo preview. En modo escritorio nativo, esto compila y sella el paquete C++20 en la carpeta de exportaciones.'),
        type: 'info',
        confirmText: t('audiolab.dialogs.gotItBtn', 'Entendido')
      });
    }
  },

  openCertificationReport() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openCertificationReport' });
    } else {
      window.open('./report_preview.html', '_blank');
    }
  },

  playAuditionAudio(type, boostDb = 0) {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', {
        action: 'playAudition',
        auditionType: type,
        boostDb
      });
    } else {
      this.showToast(`Audición: ${type} (${boostDb > 0 ? '+' + boostDb + ' dB' : '0 dB'})`);
    }
  },

  stopAuditionAudio() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'stopAudition' });
    }
  },

  openMeasurementViewer() {
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'openMeasurementViewer' });
    } else {
      this.showToast('Visor FAIR / LNL solo disponible en modo nativo C++');
    }
  }
};

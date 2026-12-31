import { AboutDialog } from '@components/AboutDialog/index.js';
import { createSynthI18n } from '@components/I18n/index.js';
import { AUDIOLAB_EN } from '../locales/en.js';
import { AUDIOLAB_ES } from '../locales/es.js';
import { patchBrowserDialogs } from '../components/SoundIdModal.js';

export const initAndThemeMethods = {
  init() {
    window.addEventListener('error', (e) => {
      console.error('[WebUI Uncaught Error]', e);
      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', {
          action: 'jsError',
          message: e.message || String(e),
          filename: e.filename || '',
          lineno: e.lineno || 0,
          colno: e.colno || 0,
          stack: e.error ? (e.error.stack || e.error.toString()) : ''
        });
      }
    });

    window.addEventListener('unhandledrejection', (e) => {
      console.error('[WebUI Unhandled Rejection]', e);
      if (window.__JUCE__ && window.__JUCE__.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', {
          action: 'jsError',
          message: 'UnhandledRejection: ' + (e.reason ? (e.reason.stack || e.reason.message || String(e.reason)) : 'unknown')
        });
      }
    });

    patchBrowserDialogs();
    this.i18n = createSynthI18n({
      locales: { en: AUDIOLAB_EN, es: AUDIOLAB_ES },
      storageKey: 'abdaudiolab.locale',
      defaultLocale: 'es',
      detectBrowserLocale: false
    });
    window.__audiolab_i18n = this.i18n;
    if (typeof document !== 'undefined') {
      document.documentElement.lang = this.i18n?.getLocale?.() || 'es';
    }
    this.applyTheme(this.currentTheme);
    this.renderShell();
    this.mountNavBar();
    this.mountVuMeters();
    this.mountAboutDialog();
    this.mountVirtualKeyboard();
    this.mountCopilotShell();
    this.attachGlobalEvents();
    this.updateSessionSummary();
    this.renderCurrentStage();

    if (this.isNativeHost) {
      this.attachNativeBridge();
    } else {
      this.currentAudioDevice = {
        deviceName: 'Realtek High Definition Audio',
        activeInputs: 2,
        activeOutputs: 2,
        audioInOk: true,
        audioOutOk: true,
        audioInName: 'Realtek High Definition Audio (2 in)',
        audioOutName: 'Realtek High Definition Audio (2 out)',
        availableMidiInputs: ['USB MIDI Interface'],
        availableMidiOutputs: ['Microsoft GS Wavetable Synth'],
        midiInOk: false,
        midiInName: 'None / Disconnected',
        midiOutOk: true,
        midiOutName: 'Microsoft GS Wavetable Synth'
      };
      this.updateAudioMidiStatusPill(this.currentAudioDevice);
    }

    window.app = this;
    window.setTheme = (themeName) => { this.applyTheme(themeName); };
  },

  applyTheme(themeName) {
    this.currentTheme = themeName;
    document.documentElement.setAttribute('data-theme', themeName);
    if (document.body) {
      document.body.setAttribute('data-theme', themeName);
      document.body.className = `theme-${themeName} skin-${themeName} chassis`;
    }

    const sunIcon = document.getElementById('themeIconSun');
    const moonIcon = document.getElementById('themeIconMoon');
    if (sunIcon && moonIcon) {
      sunIcon.style.display = themeName === 'audiolab-light' ? 'none' : 'block';
      moonIcon.style.display = themeName === 'audiolab-light' ? 'block' : 'none';
    }

    const isLight = (themeName === 'audiolab-light');
    document.querySelectorAll('img').forEach(img => {
      const src = img.getAttribute('src');
      if (!src) return;
      if (isLight && src.includes('_black.')) img.src = src.replace(/_black\./g, '_white.');
      else if (!isLight && src.includes('_white.')) img.src = src.replace(/_white\./g, '_black.');
    });

    if (this.selectedTarget && this.selectedTarget.image) {
      if (isLight && this.selectedTarget.image.includes('_black.')) {
        this.selectedTarget.image = this.selectedTarget.image.replace(/_black\./g, '_white.');
      } else if (!isLight && this.selectedTarget.image.includes('_white.')) {
        this.selectedTarget.image = this.selectedTarget.image.replace(/_white\./g, '_black.');
      }
    }

    try { localStorage.setItem('abdaudiolab_theme', themeName); } catch (_) {}
    this.updateSessionSummary();
  },

  toggleTheme() {
    const nextTheme = (this.currentTheme === 'audiolab-light') ? 'audiolab' : 'audiolab-light';
    this.applyTheme(nextTheme);
    if (this.isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
      window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'setTheme', theme: nextTheme });
    }
  },

  mountAboutDialog() {
    this.aboutDialog = new AboutDialog({
      id: 'abd-about-dialog',
      appName: 'ABDAudioLab',
      category: 'ABD SYNTHS • HARDWARE PROFILING LAB',
      subtitle: 'Universal Hardware Profiling & DSP Synthesis Suite',
      version: '2.1.0',
      buildNumber: '624',
      buildDate: 'Oct 14 2026',
      details: 'DSP Engine: Farina Sine Sweep • Wiener-Hammerstein LNL • SIMD Splines • NAM / RTNeural',
      copyright: '(c) 2026 ABD Synths',
      imageSrc: './icon-192.png',
      statusText: 'All Systems Nominal',
      repo: 'ABDSynths/ABDAudioLab'
    });
  }
};

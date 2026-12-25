import { t } from '../locales/i18nHelper.js';

export const navBarMenusMethods = {
  getNavBarMenus() {
    return [
      {
        name: t('audiolab.navBar.menus.file', 'File'),
        items: [
          { id: 101, label: t('audiolab.navBar.file.newSession', 'New Profiling Session'), action: 'newSession', shortcut: 'Ctrl+N' },
          { id: 102, label: t('audiolab.navBar.file.loadSession', 'Load Session / JSON...'), action: 'loadSession', shortcut: 'Ctrl+O' },
          { id: 108, label: t('audiolab.navBar.file.recalculateOffline', 'Recalculate Model (Offline / No Retake)'), action: 'reanalyzeOffline' },
          { id: 103, label: t('audiolab.navBar.file.saveSession', 'Save Session Snapshot'), action: 'saveSession', shortcut: 'Ctrl+S' },
          { id: 104, label: t('audiolab.navBar.file.saveSessionAs', 'Save Session As...'), action: 'saveSessionAs', shortcut: 'Ctrl+Shift+S' },
          { separator: true },
          { id: 111, label: t('audiolab.navBar.file.setWorkingDir', 'Set Working Directory...'), action: 'setWorkingDirectory' },
          { id: 113, label: t('audiolab.navBar.file.scanVst', 'Scan VST Directories...'), action: 'openPluginScan', shortcut: 'F4' },
          {
            id: 112,
            label: t('audiolab.navBar.file.openFolder', 'Open Folder...'),
            submenu: [
              { id: 1121, label: t('audiolab.navBar.file.folders.working', 'Working'), action: 'openFolderWorking' },
              { id: 1122, label: t('audiolab.navBar.file.folders.presets', 'Presets'), action: 'openFolderPresets' },
              { id: 1123, label: t('audiolab.navBar.file.folders.exports', 'Exports'), action: 'openFolderExports' },
              { id: 1124, label: t('audiolab.navBar.file.folders.reports', 'Reports'), action: 'openFolderReports' },
              { id: 1125, label: t('audiolab.navBar.file.folders.sessions', 'Sessions'), action: 'openFolderSessions' },
              { id: 1126, label: t('audiolab.navBar.file.folders.loopback', 'Loopback / profiles'), action: 'openFolderLoopback' }
            ]
          },
          { separator: true },
          { id: 106, label: t('audiolab.navBar.file.exportPackage', 'Export Production Package (1-Click)'), action: 'exportPackage', shortcut: 'Ctrl+E' },
          { separator: true },
          { id: 107, label: t('audiolab.navBar.file.exit', 'Exit Application'), action: 'exit', shortcut: 'Alt+F4' }
        ]
      },
      {
        name: t('audiolab.navBar.menus.tools', 'Tools'),
        items: [
          { id: 300, label: t('audiolab.navBar.tools.audioSettings', 'Audio & MIDI Settings...'), action: 'openAudioSettings', shortcut: 'F3' },
          { id: 308, label: t('audiolab.navBar.tools.aiSettings', 'Ajustes y Motor IA...'), action: 'openAiSettings', shortcut: 'Ctrl+,' },
          { id: 301, label: t('audiolab.navBar.tools.loopbackWizard', 'Run Loopback Calibration Wizard'), action: 'goto2', shortcut: 'Ctrl+L' },
          { id: 304, label: t('audiolab.navBar.tools.toggleKeyboard', 'Toggle Virtual MIDI Keyboard'), action: 'toggleVirtualKeyboard', shortcut: 'Ctrl+K' },
          { id: 302, label: t('audiolab.navBar.tools.toggleScope', 'Toggle Floating Scope (ABDScope)...'), action: 'toggleScopeWindow' },
          { separator: true },
          { id: 305, label: t('audiolab.navBar.tools.openFairViewer', 'Open FAIR / LNL Viewer...'), action: 'openFairLnlViewer' },
          { id: 306, label: t('audiolab.navBar.tools.openAbComparator', 'Universal A/B Diff & Null-Test Comparator...'), action: 'openUniversalABComparator', shortcut: 'Ctrl+Alt+A' },
          { separator: true },
          {
            id: 307,
            label: t('audiolab.navBar.tools.language', 'Language / Idioma'),
            submenu: [
              { id: 3071, label: t('audiolab.navBar.tools.languages.es', 'Español (ES)'), action: 'setLangEs', value: 'es' },
              { id: 3072, label: t('audiolab.navBar.tools.languages.en', 'English (EN)'), action: 'setLangEn', value: 'en' }
            ]
          },
          { separator: true },
          { id: 303, label: t('audiolab.navBar.tools.openHtmlReport', 'Open Publication-Grade HTML Report'), action: 'openHtmlReport', shortcut: 'F2' }
        ]
      },
      {
        name: t('audiolab.navBar.menus.help', 'Help'),
        items: [
          { id: 901, label: t('audiolab.navBar.help.wiki', 'Metrological Documentation / Wiki'), action: 'wiki', shortcut: 'F1' },
          { id: 902, label: t('audiolab.navBar.help.updates', 'Check for Updates...'), action: 'updates' },
          { separator: true },
          { id: 900, label: t('audiolab.navBar.help.about', 'About ABDAudioLab...'), action: 'about' }
        ]
      }
    ];
  }
};

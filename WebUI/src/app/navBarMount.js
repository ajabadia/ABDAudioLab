import { SynthNavBar } from '@components/SynthNavBar/index.js';
import { loadLabAiConfig } from '../ai/labAiConfig.js';

function getNavBarRightSlotHtml() {
  return `
    <div style="position:relative; display:inline-flex; align-items:center; gap:8px;">
      <div id="navAudioMidiPill" role="button" tabindex="0" title="Audio &amp; MIDI Configuration - Select audio interfaces, buffer sizes, sample rate, and MIDI routing" class="nav-status-pill">
        <span style="display:inline-flex; align-items:center; justify-content:center; color:var(--color-text-muted);">
          <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round">
            <circle cx="12" cy="12" r="3"></circle>
            <path d="M19.4 15a1.65 1.65 0 0 0 .33 1.82l.06.06a2 2 0 0 1 0 2.83 2 2 0 0 1-2.83 0l-.06-.06a1.65 1.65 0 0 0-1.82-.33 1.65 1.65 0 0 0-1 1.51V21a2 2 0 0 1-2 2 2 2 0 0 1-2-2v-.09A1.65 1.65 0 0 0 9 19.4a1.65 1.65 0 0 0-1.82.33l-.06.06a2 2 0 0 1-2.83 0 2 2 0 0 1 0-2.83l.06-.06a1.65 1.65 0 0 0 .33-1.82 1.65 1.65 0 0 0-1.51-1H3a2 2 0 0 1-2-2 2 2 0 0 1 2-2h.09A1.65 1.65 0 0 0 4.6 9a1.65 1.65 0 0 0-.33-1.82l-.06-.06a2 2 0 0 1 0-2.83 2 2 0 0 1 2.83 0l.06.06a1.65 1.65 0 0 0 1.82.33H9a1.65 1.65 0 0 0 1-1.51V3a2 2 0 0 1 2-2 2 2 0 0 1 2 2v.09a1.65 1.65 0 0 0 1 1.51 1.65 1.65 0 0 0 1.82-.33l.06-.06a2 2 0 0 1 2.83 0 2 2 0 0 1 0 2.83l-.06.06a1.65 1.65 0 0 0-.33 1.82V9a1.65 1.65 0 0 0 1.51 1H21a2 2 0 0 1 2 2 2 2 0 0 1-2 2h-.09a1.65 1.65 0 0 0-1.51 1z"></path>
          </svg>
        </span>
        <span style="width:1px; height:12px; background:var(--color-panel-border); margin:0 1px;"></span>
        <span class="status-indicator"><span id="pillLedAudioIn" style="width:6.5px; height:6.5px; border-radius:50%; background:var(--color-danger); display:inline-block;"></span><span>A-IN</span></span>
        <span class="status-indicator"><span id="pillLedAudioOut" style="width:6.5px; height:6.5px; border-radius:50%; background:var(--color-danger); display:inline-block;"></span><span>A-OUT</span></span>
        <span class="status-indicator"><span id="pillLedMidiIn" style="width:6.5px; height:6.5px; border-radius:50%; background:var(--color-danger); display:inline-block;"></span><span>M-IN</span></span>
        <span class="status-indicator"><span id="pillLedMidiOut" style="width:6.5px; height:6.5px; border-radius:50%; background:var(--color-danger); display:inline-block;"></span><span>M-OUT</span></span>
      </div>
      <button id="navAiStatusPill" type="button" class="btn btn-sm" title="Ajustes de Motor IA y Metrología (Ctrl+,)" style="position:relative; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); color:var(--color-text-main); font-weight:700; cursor:pointer; padding:3px 9px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; gap:6px; height:28px; box-sizing:border-box; font-size:10px; letter-spacing:0.5px;">
        <span id="navAiStatusDot" style="width:6px; height:6px; border-radius:50%; background:var(--color-accent); display:inline-block;"></span>
        <span id="navAiStatusText">100% DETERMINISTA</span>
      </button>
      <button id="navAbCompareBtn" type="button" class="btn btn-sm" title="Universal A/B Diff & Null-Test Comparator (Ctrl+Alt+A)" style="position:relative; background:var(--color-panel-surface); border:1px solid rgba(var(--color-accent-rgb, 0, 230, 118), 0.4); color:var(--color-accent); font-weight:700; cursor:pointer; padding:3px 8px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; gap:5px; height:28px; box-sizing:border-box; font-size:10.5px;">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M16 3h5v5"></path><path d="M4 20L21 3"></path><path d="M21 16v5h-5"></path><path d="M15 15l6 6"></path><path d="M4 4l5 5"></path></svg>
        <span>A/B DIFF</span>
      </button>
      <button id="navVirtualKeyboardBtn" type="button" class="btn btn-sm" title="Toggle Virtual MIDI Keyboard (Ctrl+K)" style="position:relative; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); color:var(--color-text-main); cursor:pointer; padding:3px 7px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; height:28px; box-sizing:border-box;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="4" width="20" height="16" rx="2"></rect><line x1="6" y1="4" x2="6" y2="12"></line><line x1="10" y1="4" x2="10" y2="12"></line><line x1="14" y1="4" x2="14" y2="12"></line><line x1="18" y1="4" x2="18" y2="12"></line></svg>
      </button>
      <button id="navCopilotBtn" type="button" class="btn btn-sm" title="Copilot Asistente y Registro Metrológico (F1)" style="position:relative; background:var(--color-panel-surface); border:1px solid rgba(var(--color-accent-rgb, 0, 230, 118), 0.35); color:var(--color-accent); cursor:pointer; padding:3px 8px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; gap:5px; height:28px; box-sizing:border-box; font-size:10.5px; font-weight:700;">
        <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M12 2a10 10 0 1 0 10 10A10 10 0 0 0 12 2zm0 14v-4m0-4h.01"/></svg>
        <span>COPILOT</span>
      </button>
      <button id="navTargetDeviceBtn" type="button" class="btn btn-sm" title="Target Device: BOSS DS-1 Distortion" style="position:relative; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); color:var(--color-text-main); cursor:pointer; padding:3px 6px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; height:28px; min-width:28px; box-sizing:border-box;">
        <img id="navTargetDeviceImg" src="models/boss-ds1.webp" alt="Target Device" style="max-height:20px; max-width:26px; object-fit:contain; border-radius:2px; display:block;" onerror="this.style.display='none'; document.getElementById('navTargetDeviceFallback').style.display='inline-flex';" />
        <span id="navTargetDeviceFallback" style="font-size:10px; font-weight:700; color:var(--color-text-muted); display:none;">DEV</span>
      </button>
      <button id="navThemeToggleBtn" type="button" class="btn btn-sm btn-theme" title="Toggle Light / Dark Theme" style="position:relative; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); color:var(--color-text-main); cursor:pointer; padding:6px 10px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center;">
        <svg id="themeIconSun" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="5"/><line x1="12" y1="1" x2="12" y2="3"/><line x1="12" y1="21" x2="12" y2="23"/><line x1="4.22" y1="4.22" x2="5.64" y2="5.64"/><line x1="18.36" y1="18.36" x2="19.78" y2="19.78"/><line x1="1" y1="12" x2="3" y2="12"/><line x1="21" y1="12" x2="23" y2="12"/><line x1="4.22" y1="19.78" x2="5.64" y2="18.36"/><line x1="18.36" y1="5.64" x2="19.78" y2="4.22"/></svg>
        <svg id="themeIconMoon" width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="display:none;"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"/></svg>
      </button>
      <button id="navBellBtn" type="button" class="btn btn-sm btn-bell" title="System Notifications" style="position:relative; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); color:var(--color-text-main); cursor:pointer; padding:6px 10px; border-radius:6px; display:inline-flex; align-items:center; justify-content:center; margin-right:12px;">
        <svg width="15" height="15" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M6 8a6 6 0 0 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/></svg>
        <span id="navBellBadge" style="display:none; position:absolute; top:-4px; right:-4px; background:var(--color-danger); color:var(--color-text-main); font-size:9px; font-weight:700; border-radius:50%; min-width:14px; height:14px; line-height:14px; text-align:center; padding:0 2px;">0</span>
      </button>
    </div>
  `;
}

export const navBarMountMethods = {
  mountNavBar() {
    const navContainer = document.getElementById('navBarContainer');
    if (!navContainer) return;
    const currentLang = (this.i18n && typeof this.i18n.getLocale === 'function') ? this.i18n.getLocale() : 'es';

    this.navBar = new SynthNavBar({
      container: navContainer,
      brandPosition: 'right',
      brand: {
        logoHtml: `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="var(--color-accent)" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" style="filter: drop-shadow(0 0 6px rgba(var(--color-accent-rgb, 0, 230, 118), 0.6)); margin-right: 4px;"><path d="M2 12h3l3-7 4 14 3-7h7"/><circle cx="12" cy="12" r="10" stroke-width="1.2" stroke-dasharray="2 2" stroke="rgba(var(--color-accent-rgb, 0, 230, 118), 0.4)"/></svg>`,
        title: 'ABDAudioLab',
        subtitle: 'Metrology & DSP Profiler'
      },
      activeValues: {
        setLangEs: currentLang === 'es' ? 'es' : null,
        setLangEn: currentLang === 'en' ? 'en' : null
      },
      menus: this.getNavBarMenus(),
      actions: {
        newSession: () => this.newSession(),
        loadSession: () => this.loadSession(),
        loadFixtureApproved: () => this.loadPredefinedFixture('fixture_approved.json'),
        loadFixtureDexed: () => this.loadPredefinedFixture('dexed_warnings.json'),
        loadFixtureTampered: () => this.loadPredefinedFixture('tampered_hash_mismatch.json'),
        loadFixtureInconclusive: () => this.loadPredefinedFixture('inconclusive.json'),
        loadFixtureRejected: () => this.loadPredefinedFixture('rejected.json'),
        saveSession: () => this.saveSession(),
        saveSessionAs: () => this.saveSessionAs(),
        openFolderWorking: () => this.openDataFolder('working'),
        openFolderPresets: () => this.openDataFolder('presets'),
        openFolderExports: () => this.openDataFolder('exports'),
        openFolderReports: () => this.openDataFolder('reports'),
        openFolderSessions: () => this.openDataFolder('sessions'),
        openFolderLoopback: () => this.openDataFolder('loopback'),
        setWorkingDirectory: () => this.setWorkingDirectory(),
        openPluginScan: () => this.openPluginScan(),
        goto1: () => this.navigateToStage(1),
        goto2: () => this.navigateToStage(2),
        goto3: () => this.navigateToStage(3),
        goto4: () => this.navigateToStage(4),
        goto5: () => this.navigateToStage(5),
        openAudioSettings: () => this.openAudioSettings(),
        openAiSettings: () => this.openAiSettingsModal(),
        toggleVirtualKeyboard: () => this.toggleVirtualKeyboard(),
        toggleCopilot: () => this.toggleCopilot(),
        toggleScopeWindow: () => this.toggleScopeWindow(),
        openFairLnlViewer: () => this.openFairLnlViewer(),
        openUniversalABComparator: () => this.openUniversalABComparator(),
        openMultiContainerComparator: () => this.openUniversalABComparator(),
        setLangEs: () => this.setLanguage('es'),
        setLangEn: () => this.setLanguage('en'),
        openHtmlReport: () => this.openCertificationReport(),
        exportPackage: () => this.exportProductionPackage(),
        exit: () => this.exitApplication(),
        updates: () => { if (this.aboutDialog) { this.aboutDialog.open(); this.aboutDialog.checkForUpdates(); } },
        about: () => { if (this.aboutDialog) this.aboutDialog.open(); }
      },
      rightSlot: getNavBarRightSlotHtml()
    });

    this.startupNotices = [];
    this.createStartupWarningsModal();

    const bindClick = (id, fn) => {
      const el = document.getElementById(id);
      if (el) el.addEventListener('click', (e) => { e.stopPropagation(); fn(); });
      return el;
    };

    const pillBtn = bindClick('navAudioMidiPill', () => this.openAudioSettings());
    if (pillBtn) {
      pillBtn.addEventListener('keydown', (e) => {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); this.openAudioSettings(); }
      });
    }
    if (bindClick('navAiStatusPill', () => this.openAiSettingsModal())) this.updateAiHudPill();

    window.addEventListener('abdaudiolab:ai-config-changed', () => {
      const cfg = loadLabAiConfig();
      if (this.copilotOrchestrator?.saveToStorage) {
        this.copilotOrchestrator.saveToStorage({
          engineMode: cfg.enabled ? (cfg.tasks?.guideAndLogs || 'deterministic') : 'deterministic'
        });
      }
      this.updateAiHudPill();
    });

    bindClick('navCopilotBtn', () => this.toggleCopilot());
    bindClick('navTargetDeviceBtn', () => this.navigateToStage(1));
    bindClick('navAbCompareBtn', () => this.openUniversalABComparator());
    bindClick('navBellBtn', () => this.toggleStartupWarningsModal());
    bindClick('navThemeToggleBtn', () => this.toggleTheme());

    this.applyTheme(this.currentTheme);
    this.updateAudioMidiStatusPill(this.currentAudioDevice);
  }
};

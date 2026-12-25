import { VuMeter } from '@components/vuMeter.js';
import { VirtualKeyboardDrawer } from '../components/VirtualKeyboardDrawer.js';

export const startupAndMetersMethods = {
  updateAudioMidiStatusPill(dev) {
    const pill = document.getElementById('navAudioMidiPill');
    if (!pill) return;

    const audioInOk = !!(dev && (dev.audioInOk ?? (typeof dev.activeInputs === 'number' && dev.activeInputs > 0)));
    const audioOutOk = !!(dev && (dev.audioOutOk ?? (typeof dev.activeOutputs === 'number' && dev.activeOutputs > 0)));
    const midiInOk = !!(dev && (dev.midiInOk ?? (Array.isArray(dev.availableMidiInputs) && dev.availableMidiInputs.length > 0)));
    const midiOutOk = !!(dev && (dev.midiOutOk ?? (Array.isArray(dev.availableMidiOutputs) && dev.availableMidiOutputs.length > 0)));

    const greenDot = 'background:var(--color-accent); box-shadow:0 0 5px var(--color-accent-glow, rgba(0,230,118,0.7));';
    const redDot = 'background:var(--color-danger); box-shadow:0 0 4px var(--color-danger-glow, rgba(217,38,56,0.6));';
    const setLed = (id, ok) => {
      const el = document.getElementById(id);
      if (el) el.style.cssText = `width:6.5px; height:6.5px; border-radius:50%; display:inline-block; transition:background-color 0.2s, box-shadow 0.2s; ${ok ? greenDot : redDot}`;
    };

    setLed('pillLedAudioIn', audioInOk);
    setLed('pillLedAudioOut', audioOutOk);
    setLed('pillLedMidiIn', midiInOk);
    setLed('pillLedMidiOut', midiOutOk);

    const aInName = dev?.audioInName || (audioInOk ? (dev?.deviceName || 'Active Audio Input') : 'Disconnected');
    const aOutName = dev?.audioOutName || (audioOutOk ? (dev?.deviceName || 'Active Audio Output') : 'Disconnected');
    const mInName = dev?.midiInName || (midiInOk ? (dev?.availableMidiInputs?.[0] || 'Active MIDI In') : 'Disconnected');
    const mOutName = dev?.midiOutName || (midiOutOk ? (dev?.availableMidiOutputs?.[0] || 'Active MIDI Out') : 'Disconnected');

    pill.title = `AUDIO & MIDI HARDWARE STATUS:\n----------------------------------------\n• Audio In:  ${aInName} [${audioInOk ? 'OK' : 'DISCONNECTED'}]\n• Audio Out: ${aOutName} [${audioOutOk ? 'OK' : 'DISCONNECTED'}]\n• MIDI In:   ${mInName} [${midiInOk ? 'OK' : 'DISCONNECTED'}]\n• MIDI Out:  ${mOutName} [${midiOutOk ? 'OK' : 'DISCONNECTED'}]\n----------------------------------------\nClick to configure Audio & MIDI.`;
  },

  createStartupWarningsModal() {
    if (document.getElementById('startupWarningsOverlay')) return;
    const overlay = document.createElement('div');
    overlay.id = 'startupWarningsOverlay';
    overlay.style.cssText = 'display:none; position:fixed; inset:0; background:rgba(0,0,0,0.55); z-index:99999; align-items:center; justify-content:center; backdrop-filter:blur(2px);';
    overlay.innerHTML = `
      <div id="startupWarningsCard" style="width:540px; max-width:92vw; max-height:80vh; background:var(--color-panel-bg); border:1px solid var(--color-panel-border); border-radius:10px; box-shadow:var(--shadow-elevation-3); display:flex; flex-direction:column; padding:22px; box-sizing:border-box;">
        <div style="font-size:10px; font-weight:700; color:var(--color-warning); letter-spacing:0.8px; margin-bottom:4px;">SYSTEM NOTIFICATIONS</div>
        <div id="startupWarningsTitle" style="font-size:16px; font-weight:700; color:var(--color-text-main); margin-bottom:14px;">Avisos del arranque (0)</div>
        <div id="startupWarningsList" style="flex:1; overflow-y:auto; margin-bottom:18px; display:flex; flex-direction:column; gap:8px; max-height:360px; font-size:13px; color:var(--color-text-muted);">
          <div style="color:var(--color-text-dim); font-size:13px; padding:12px 0;">No hay avisos pendientes del arranque.</div>
        </div>
        <div style="display:flex; justify-content:flex-end;">
          <button id="startupWarningsCloseBtn" type="button" class="btn btn-sm btn-primary" style="padding:7px 22px; border-radius:6px; font-size:13px; font-weight:600; cursor:pointer;">CERRAR</button>
        </div>
      </div>
    `;
    document.body.appendChild(overlay);
    const closeBtn = overlay.querySelector('#startupWarningsCloseBtn');
    if (closeBtn) closeBtn.addEventListener('click', () => this.dismissStartupWarnings());
    overlay.addEventListener('click', (e) => { if (e.target === overlay) this.dismissStartupWarnings(); });
  },

  setStartupNotices(notices) {
    this.startupNotices = Array.isArray(notices) ? notices : [];
    const badge = document.getElementById('navBellBadge');
    const bellBtn = document.getElementById('navBellBtn');
    const count = this.startupNotices.length;
    if (badge) {
      if (count > 0) {
        badge.textContent = count;
        badge.style.display = 'block';
        if (bellBtn) bellBtn.style.color = 'var(--color-warning)';
      } else {
        badge.style.display = 'none';
        if (bellBtn) bellBtn.style.color = 'var(--color-text-muted)';
      }
    }
  },

  toggleStartupWarningsModal() {
    const overlay = document.getElementById('startupWarningsOverlay');
    if (!overlay) return;
    if (overlay.style.display === 'flex') { overlay.style.display = 'none'; return; }

    const title = document.getElementById('startupWarningsTitle');
    const list = document.getElementById('startupWarningsList');
    if (title) title.textContent = `Avisos del arranque (${this.startupNotices.length})`;
    if (list) {
      if (this.startupNotices.length === 0) {
        list.innerHTML = '<div style="color:var(--color-text-dim); font-size:13px; padding:12px 0;">No hay avisos pendientes del arranque.</div>';
      } else {
        list.innerHTML = this.startupNotices.map((n, i) => `
          <div style="background:rgba(255,255,255,0.03); border:1px solid var(--color-panel-border); border-radius:6px; padding:10px 12px; display:flex; gap:10px; align-items:flex-start;">
            <span style="color:var(--color-warning); font-weight:700;">#${i + 1}</span>
            <div style="flex:1; word-break:break-word; line-height:1.4;">${typeof n === 'string' ? n : (n.text || JSON.stringify(n))}</div>
          </div>
        `).join('');
      }
    }
    overlay.style.display = 'flex';
  },

  dismissStartupWarnings() {
    const overlay = document.getElementById('startupWarningsOverlay');
    if (overlay) overlay.style.display = 'none';
    const badge = document.getElementById('navBellBadge');
    if (badge) badge.style.display = 'none';
    const bellBtn = document.getElementById('navBellBtn');
    if (bellBtn) bellBtn.style.color = 'var(--color-text-muted)';
  },

  mountVuMeters() {
    const container = document.getElementById('vuMetersMount');
    if (!container) return;
    this.vuMeter = new VuMeter(container, {
      channels: 2,
      labels: ['IN', 'OUT'],
      minDb: -60,
      maxDb: 0,
      clipThreshold: -0.5,
      width: 14
    });
  },

  mountVirtualKeyboard() {
    const mount = document.getElementById('virtualKeyboardMount');
    if (!mount) return;
    this.virtualKeyboard = new VirtualKeyboardDrawer({ container: mount, isNativeHost: this.isNativeHost });
  },

  toggleVirtualKeyboard(forceState) {
    if (this.virtualKeyboard) this.virtualKeyboard.toggle(forceState);
  }
};

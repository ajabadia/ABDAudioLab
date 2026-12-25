/**
 * VirtualKeyboardDrawer.js
 * Collapsible bottom virtual MIDI keyboard drawer for ABDAudioLab.
 * Powered by ABDShared official @abdsynths/midi-keyb (single source of truth).
 *
 * Features:
 *   - Responsive keybed (adaptive octave count, touch, mouse, QWERTY, velocity)
 *   - Animated filmstrip Pitch & Mod Wheels (@abdsynths/shared/components/wheel.js)
 *   - Octave shift (-3 to +3), Sustain pedal, and Panic (All Notes Off)
 *   - Zero heap allocation real-time MIDI streaming via C++ IPC (midiNoteOn, midiNoteOff, midiPitchBend, midiController, midiAllNotesOff)
 *   - Theme synchronized with ABDAudioLab dark/light palettes
 */

import '@abdsynths/midi-keyb/keyboard.css';
import '@abdsynths/shared/styles/components/keyboard.css';
import {
  emitMidiNoteOn,
  emitMidiNoteOff,
  emitMidiPitchBend,
  emitMidiModWheel,
  emitMidiPanic
} from './keyboard/keyboardMidiIpc.js';
import {
  buildKeyboardDrawerHtml,
  getChevronUpSvg,
  getChevronDownSvg
} from './keyboard/keyboardDrawerTemplate.js';
import {
  formatMidiNoteName,
  refreshNotePill,
  mountKeyboardInstance
} from './keyboard/keyboardMount.js';

export class VirtualKeyboardDrawer {
  constructor(options = {}) {
    this.container = options.container || document.body;
    this.isNativeHost = options.isNativeHost !== undefined
      ? options.isNativeHost
      : (typeof window !== 'undefined' && !!(window.__JUCE__ && window.__JUCE__.backend));
    this.midiChannel = options.midiChannel || 1;
    this.isExpanded = false;
    this.keyboardInstance = null;
    this.onToggleCallback = options.onToggle || null;
    this.activeNoteNames = new Map();

    try {
      this.isExpanded = localStorage.getItem('abdaudiolab_keyboard_expanded') === 'true';
    } catch (_) {}

    this.init();
  }

  init() {
    this.drawerEl = document.createElement('div');
    this.drawerEl.id = 'virtualKeyboardDrawer';
    this.drawerEl.className = `virtual-keyboard-drawer ${this.isExpanded ? 'expanded' : 'collapsed'}`;
    this.container.appendChild(this.drawerEl);

    this.render();
    this.mountSharedKeyboard();
    this.attachDrawerEvents();
  }

  render() {
    this.drawerEl.innerHTML = buildKeyboardDrawerHtml(this.isExpanded);
  }

  mountSharedKeyboard() {
    this.keyboardInstance = mountKeyboardInstance(this);
  }

  attachDrawerEvents() {
    const expandBtn = this.drawerEl.querySelector('#kbdExpandToggleBtn');
    const titleBtn = this.drawerEl.querySelector('#kbdHeaderTitleBtn');
    if (expandBtn) expandBtn.addEventListener('click', () => this.toggle());
    if (titleBtn) titleBtn.addEventListener('click', () => this.toggle());

    window.addEventListener('keydown', (e) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        const tag = document.activeElement ? document.activeElement.tagName.toLowerCase() : '';
        if (tag === 'input' || tag === 'textarea') return;
        e.preventDefault();
        this.toggle();
      }
    });
  }

  toggle(forceState) {
    this.isExpanded = typeof forceState === 'boolean' ? forceState : !this.isExpanded;
    this.drawerEl.classList.toggle('expanded', this.isExpanded);
    this.drawerEl.classList.toggle('collapsed', !this.isExpanded);

    try {
      localStorage.setItem('abdaudiolab_keyboard_expanded', String(this.isExpanded));
    } catch (_) {}

    const toggleBtn = this.drawerEl.querySelector('#kbdExpandToggleBtn');
    if (toggleBtn) {
      toggleBtn.innerHTML = this.isExpanded ? this.getChevronDownSvg() : this.getChevronUpSvg();
    }
    if (this.onToggleCallback) {
      this.onToggleCallback(this.isExpanded);
    }
  }

  sendMidiNoteOn(note, velocity) {
    emitMidiNoteOn(this.isNativeHost, this.midiChannel, note, velocity);
  }

  sendMidiNoteOff(note) {
    emitMidiNoteOff(this.isNativeHost, this.midiChannel, note);
  }

  sendMidiPitchBend(normalized) {
    emitMidiPitchBend(this.isNativeHost, this.midiChannel, normalized);
  }

  sendMidiModWheel(normalized) {
    emitMidiModWheel(this.isNativeHost, this.midiChannel, normalized);
  }

  sendMidiPanic() {
    emitMidiPanic(this.isNativeHost, this.midiChannel);
  }

  addActiveNoteVisual(note) {
    this.activeNoteNames.set(note, formatMidiNoteName(note));
    this.updateNotePill();
  }

  removeActiveNoteVisual(note) {
    this.activeNoteNames.delete(note);
    this.updateNotePill();
  }

  updateNotePill() {
    refreshNotePill(this.drawerEl, this.activeNoteNames);
  }

  getChevronUpSvg() {
    return getChevronUpSvg();
  }

  getChevronDownSvg() {
    return getChevronDownSvg();
  }

  destroy() {
    if (this.keyboardInstance && typeof this.keyboardInstance.destroy === 'function') {
      this.keyboardInstance.destroy();
    }
    if (this.drawerEl && this.drawerEl.parentNode) {
      this.drawerEl.parentNode.removeChild(this.drawerEl);
    }
  }
}

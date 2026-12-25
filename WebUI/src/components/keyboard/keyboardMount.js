/**
 * Shared keyboard mounting helper and active-note pill display helpers.
 */
import { createKeyboard } from '@abdsynths/midi-keyb';

const NOTE_NAMES = ['C', 'C#', 'D', 'D#', 'E', 'F', 'F#', 'G', 'G#', 'A', 'A#', 'B'];

export function formatMidiNoteName(note) {
  return NOTE_NAMES[note % 12] + (Math.floor(note / 12) - 1);
}

export function refreshNotePill(drawerEl, activeNoteNames) {
  const pill = drawerEl.querySelector('#kbdActiveNotePill');
  if (!pill) return;
  if (activeNoteNames.size === 0) {
    pill.textContent = 'IDLE';
    pill.classList.remove('active');
  } else {
    pill.textContent = Array.from(activeNoteNames.values()).slice(-3).join(' ');
    pill.classList.add('active');
  }
}

export function mountKeyboardInstance(drawer) {
  return createKeyboard({
    containerId: 'piano-keyboard',
    wheelPitchId: 'abdKbdPitchWheel',
    wheelModId: 'abdKbdModWheel',
    octUpId: 'abdKbdOctUp',
    octDownId: 'abdKbdOctDown',
    ledUpId: 'abdKbdLedUp',
    ledDownId: 'abdKbdLedDown',
    panicBtnId: 'abdKbdPanicBtn',
    sustainBtnId: 'abdKbdSustainBtn',
    onNoteOn: (note, velocity) => {
      drawer.sendMidiNoteOn(note, velocity);
      drawer.addActiveNoteVisual(note);
    },
    onNoteOff: (note) => {
      drawer.sendMidiNoteOff(note);
      drawer.removeActiveNoteVisual(note);
    },
    onPitchBend: (normalized) => drawer.sendMidiPitchBend(normalized),
    onModWheel: (normalized) => drawer.sendMidiModWheel(normalized),
    onPanic: () => {
      drawer.sendMidiPanic();
      drawer.activeNoteNames.clear();
      drawer.updateNotePill();
    },
    onOctaveChange: (oct) => {
      const pill = drawer.drawerEl.querySelector('#kbdOctaveDisplay');
      if (pill) pill.textContent = `OCT ${oct > 0 ? '+' : ''}${oct}`;
    },
    config: {
      numOctaves: 3,
      startNote: 48,
      fixedOctaves: false,
      velocitySource: 'y-pos',
      velocityCurve: 'normal',
      enableQwerty: true,
      enableTouch: true,
      enablePressureDisplay: true,
      enablePitchBendDisplace: true,
      enableIvoryTexture: false,
      enableVintageWear: false
    }
  });
}

/**
 * Zero-heap-allocation MIDI IPC dispatchers for VirtualKeyboardDrawer.
 */

export function emitMidiNoteOn(isNativeHost, midiChannel, note, velocity) {
  if (isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
    window.__JUCE__.backend.emitEvent('nativeEvent', {
      action: 'midiNoteOn',
      note: Math.round(note),
      velocity: Math.max(1, Math.min(127, Math.round((velocity || 0.8) * 127))),
      channel: midiChannel
    });
  }
}

export function emitMidiNoteOff(isNativeHost, midiChannel, note) {
  if (isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
    window.__JUCE__.backend.emitEvent('nativeEvent', {
      action: 'midiNoteOff',
      note: Math.round(note),
      channel: midiChannel
    });
  }
}

export function emitMidiPitchBend(isNativeHost, midiChannel, normalized) {
  if (isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
    window.__JUCE__.backend.emitEvent('nativeEvent', {
      action: 'midiPitchBend',
      value: normalized,
      channel: midiChannel
    });
  }
}

export function emitMidiModWheel(isNativeHost, midiChannel, normalized) {
  if (isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
    window.__JUCE__.backend.emitEvent('nativeEvent', {
      action: 'midiController',
      controller: 1,
      value: Math.max(0, Math.min(127, Math.round((normalized || 0) * 127))),
      channel: midiChannel
    });
  }
}

export function emitMidiPanic(isNativeHost, midiChannel) {
  if (isNativeHost && window.__JUCE__ && window.__JUCE__.backend) {
    window.__JUCE__.backend.emitEvent('nativeEvent', {
      action: 'midiAllNotesOff',
      channel: midiChannel
    });
  }
}

import { getAudioInterfaceImage } from '../stage2_calibration.js';
import { getThemeAudioInterfaceImage, getThemeNoDeviceImage } from './themeImages.js';

export function buildTopologyData(targetInfo, audioDevice) {
  const devName = (audioDevice && audioDevice.deviceName) ? audioDevice.deviceName : 'Speakers (Realtek(R) Audio)';
  const sampleRate = (audioDevice && audioDevice.sampleRate) ? audioDevice.sampleRate : 48000;
  const bufSize = (audioDevice && audioDevice.bufferSize) ? audioDevice.bufferSize : 256;

  const audioDevImg = getAudioInterfaceImage(devName);
  const audioDevThemeClass = (audioDevImg.includes('auidomididev') || audioDevImg.includes('audiomididev') || audioDevImg.includes('nodevice')) ? 'theme-img-interface' : '';

  const devices = [
    {
      id: 'dev_0',
      name: devName,
      details: `${sampleRate} Hz • ${bufSize} spls (Audio Assigned)`,
      image: audioDevImg,
      themeClass: audioDevThemeClass,
      assigned: true,
      hasAudio: true,
      hasMidi: false,
      ports: [
        { id: 'audioOut_1', name: 'OUT 1 (Probe)', type: 'audioOut', connected: true },
        { id: 'audioIn_1', name: 'IN 1 (Return)', type: 'audioIn', connected: true }
      ]
    }
  ];

  const hasTarget = !!(targetInfo && targetInfo.name);
  const targetPorts = [
    { id: 'audioIn', name: 'Audio IN (Probe Stimulus Input)', type: 'audioIn', connected: true },
    { id: 'audioOut', name: 'Audio OUT (Synthesizer / Effect Output)', type: 'audioOut', connected: true },
    ...(targetInfo && targetInfo.midi ? [{ id: 'midiIn', name: 'MIDI IN (Automation Control)', type: 'midiIn', connected: true }] : [])
  ];

  const target = hasTarget ? {
    name: targetInfo.name,
    category: targetInfo.category,
    details: targetInfo.details || `Profile: ${targetInfo.name}`,
    image: targetInfo.image || 'models/placeholder-synth.svg',
    hasMidi: !!targetInfo.midi,
    isVirtual: !!(targetInfo.isPlugin || (targetInfo.category && targetInfo.category.toLowerCase().includes('plugin'))),
    ports: targetPorts
  } : {
    name: 'No Target Selected',
    category: 'Awaiting Hardware Selection',
    details: 'Select a profile from catalog or load a VST3 plugin',
    image: getThemeNoDeviceImage(),
    themeClass: 'theme-img-nodevice',
    hasMidi: false,
    isVirtual: false
  };

  const connections = [];
  if (hasTarget) {
    connections.push(
      { type: 'audioOut', from: 'dev_0', to: 'target', fromPort: 'audioOut_1', toPort: 'audioIn' },
      { type: 'audioIn', from: 'target', to: 'dev_0', fromPort: 'audioOut', toPort: 'audioIn_1' }
    );
  }

  const midiOutName = (audioDevice && Array.isArray(audioDevice.availableMidiOutputs) && audioDevice.availableMidiOutputs.length > 0)
    ? audioDevice.availableMidiOutputs[0]
    : 'Microsoft GS Wavetable Synth';

  if (hasTarget && target.hasMidi) {
    devices.push({
      id: 'dev_midi',
      name: midiOutName,
      details: 'MIDI Out Assigned',
      image: getThemeAudioInterfaceImage(),
      themeClass: 'theme-img-interface',
      assigned: true,
      hasAudio: false,
      hasMidi: true,
      ports: [{ id: 'midiOut_1', name: 'MIDI Out', type: 'midiOut', connected: true }]
    });
    connections.push({ type: 'midiOut', from: 'dev_midi', to: 'target', fromPort: 'midiOut_1', toPort: 'midiIn' });
  } else {
    devices.push({
      id: 'dev_midi',
      name: midiOutName,
      details: 'MIDI Idle (Not routed)',
      image: getThemeAudioInterfaceImage(),
      themeClass: 'theme-img-interface',
      assigned: false,
      hasAudio: false,
      hasMidi: true,
      ports: [{ id: 'midiOut_1', name: 'MIDI Out', type: 'midiOut', connected: false }]
    });
  }

  return { target, devices, connections };
}

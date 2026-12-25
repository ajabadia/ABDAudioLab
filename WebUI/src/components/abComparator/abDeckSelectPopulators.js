/**
 * Select element populators for VST3 plugins and hardware audio channels.
 */

export function populatePluginSelect(selectEl, pluginsList, selectedId) {
  if (!selectEl) return;
  selectEl.innerHTML = '';
  if (pluginsList.length > 0) {
    pluginsList.forEach((p, idx) => {
      const opt = document.createElement('option');
      opt.value = p.fileOrIdentifier || p.name;
      opt.textContent = `${p.name || 'VST3 Plugin'} ${p.manufacturerName ? '(' + p.manufacturerName + ')' : ''}`;
      opt.dataset.pluginName = p.name;
      opt.dataset.fileOrIdentifier = p.fileOrIdentifier || '';
      if (selectedId && (opt.value === selectedId || p.name === selectedId)) opt.selected = true;
      else if (!selectedId && idx === 0) opt.selected = true;
      selectEl.appendChild(opt);
    });
  } else {
    const opt = document.createElement('option');
    opt.value = 'ref_synth';
    opt.textContent = 'ReferenceSynth VST3 (Internal Analog Model)';
    opt.dataset.pluginName = 'ReferenceSynth';
    opt.dataset.fileOrIdentifier = 'ReferenceSynth';
    selectEl.appendChild(opt);
  }
}

export function populateHardwareChannels(selectEl, audioDevice, defaultVal) {
  if (!selectEl) return;
  selectEl.innerHTML = '';
  const chNames = (audioDevice && Array.isArray(audioDevice.inputChannelNames) && audioDevice.inputChannelNames.length > 0)
    ? audioDevice.inputChannelNames
    : [];

  if (chNames.length >= 2) {
    for (let i = 0; i < chNames.length; i += 2) {
      const next = (i + 1 < chNames.length) ? chNames[i + 1] : `In ${i + 2}`;
      const opt = document.createElement('option');
      opt.value = `${i + 1}_${i + 2}`;
      opt.textContent = `Inputs ${i + 1} & ${i + 2} (${chNames[i]} + ${next} - Stereo Pair ${Math.floor(i / 2) + 1})`;
      if (opt.value === defaultVal) opt.selected = true;
      selectEl.appendChild(opt);
    }
    chNames.forEach((name, idx) => {
      const opt = document.createElement('option');
      opt.value = `${idx + 1}`;
      opt.textContent = `Input ${idx + 1} (${name} - Mono)`;
      if (opt.value === defaultVal) opt.selected = true;
      selectEl.appendChild(opt);
    });
  } else if (chNames.length === 1) {
    const opt = document.createElement('option');
    opt.value = '1';
    opt.textContent = `Input 1 (${chNames[0]} - Mono)`;
    opt.selected = true;
    selectEl.appendChild(opt);
  } else {
    [
      { val: '1_2', text: 'Inputs 1 & 2 (Stereo Pair 1)' },
      { val: '1', text: 'Input 1 (Mono - In 1)' },
      { val: '2', text: 'Input 2 (Mono - In 2)' },
      { val: '3_4', text: 'Inputs 3 & 4 (Stereo Pair 2)' }
    ].forEach(d => {
      const opt = document.createElement('option');
      opt.value = d.val;
      opt.textContent = d.text;
      if (d.value === defaultVal) opt.selected = true;
      selectEl.appendChild(opt);
    });
  }
}

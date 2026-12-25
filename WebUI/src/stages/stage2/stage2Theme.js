function isLightTheme() {
  return document.documentElement.getAttribute('data-theme') === 'audiolab-light' ||
    document.body?.getAttribute('data-theme') === 'audiolab-light';
}

export function getThemeAudioInterfaceImage() {
  return isLightTheme() ? 'interfaces/auidomididev_white.webp' : 'interfaces/auidomididev_black.webp';
}

export function getThemeNoDeviceImage() {
  return isLightTheme() ? 'interfaces/nodevice2_white.webp' : 'interfaces/nodevice2_black.webp';
}

export function isGenericInterface(devName) {
  const lower = (devName || '').toLowerCase();
  return !(
    lower.includes('realtek') || lower.includes('presonus') ||
    lower.includes('audiobox') || lower.includes('studio one') ||
    lower.includes('mx-1') || lower.includes('aira') || lower.includes('roland')
  );
}

export function isNoDeviceInterface(devName) {
  const lower = (devName || '').toLowerCase();
  return lower.includes('no device') || lower.includes('disabled') || lower.includes('none') || lower.includes('sin dispositivo') || !devName;
}

export function getAudioInterfaceImage(devName) {
  const lower = (devName || '').toLowerCase();
  if (isNoDeviceInterface(devName)) return getThemeNoDeviceImage();
  if (lower.includes('realtek')) return 'interfaces/realtek-audio.png';
  if (lower.includes('presonus') || lower.includes('audiobox')) return 'interfaces/presonus-audiobox-usb.png';
  if (lower.includes('studio one')) return 'interfaces/presonus-studio-one-usb.png';
  if (lower.includes('mx-1') || lower.includes('aira') || lower.includes('roland')) return 'interfaces/roland-mx-1.png';
  if (
    lower.includes('focusrite') || lower.includes('scarlett') ||
    lower.includes('audient') || lower.includes('motu') ||
    lower.includes('behringer') || lower.includes('volt') ||
    lower.includes('komplete') || lower.includes('steinberg') ||
    lower.includes('yamaha') || lower.includes('m-audio') ||
    lower.includes('asio') || lower.includes('usb') ||
    lower.includes('wasapi') || lower.includes('directsound') ||
    lower.includes('audio') || lower.includes('sound')
  ) {
    return 'interfaces/generic-audio-midi-interface.png';
  }
  return getThemeAudioInterfaceImage();
}

export function getNoiseFloorImage() {
  return isLightTheme() ? 'calibration/noisefloor_white.jpg' : 'calibration/noisefloor_black.jpg';
}

export function getLoopbackImage() {
  return isLightTheme() ? 'calibration/loopback_white.jpg' : 'calibration/loopback_black.jpg';
}

export function getMetrologyImage() {
  return isLightTheme() ? 'calibration/metrology_white.webp' : 'calibration/metrology_black.webp';
}

export function getInterfaceThemeClass(devName) {
  return isGenericInterface(devName) ? 'theme-img-interface' : '';
}

function isLightTheme() {
  return document.documentElement.getAttribute('data-theme') === 'audiolab-light' ||
    document.body?.getAttribute('data-theme') === 'audiolab-light';
}

function pickThemeAsset(lightPath, darkPath) {
  return isLightTheme() ? lightPath : darkPath;
}

export function getThemeHardwareImage() {
  return pickThemeAsset('models/audiohard_white.webp', 'models/audiohard_black.webp');
}

export function getThemeVstImage() {
  return pickThemeAsset('models/vst3_white.webp', 'models/vst3_black.webp');
}

export function getThemeEurorackImage() {
  return pickThemeAsset('models/eurorack2_white.webp', 'models/eurorack2_black.webp');
}

export function getThemeDigitalSynthImage() {
  return pickThemeAsset('models/digital_white.webp', 'models/digital_black.webp');
}

export function getThemePedalImage() {
  return pickThemeAsset('models/pedal_white.webp', 'models/pedal_black.webp');
}

export function getThemeAnalogSynthImage() {
  return pickThemeAsset('models/analog2_white.webp', 'models/analog2_black.webp');
}

export function getThemeDrumMachineImage() {
  return pickThemeAsset('models/drummachine_white.webp', 'models/drummachine_black.webp');
}

export function getThemeDesktopModuleImage() {
  return pickThemeAsset('models/desktop_white.webp', 'models/desktop_black.webp');
}

export function getThemePreampImage() {
  return pickThemeAsset('models/preamp_white.webp', 'models/preamp_black.webp');
}

export function getThemeRackImage() {
  return pickThemeAsset('models/rack_white.webp', 'models/rack_black.webp');
}

export function getThemeCabinetImage() {
  return pickThemeAsset('models/cabinet_white.webp', 'models/cabinet_black.webp');
}

export function getThemeAudioInterfaceImage() {
  return pickThemeAsset('interfaces/auidomididev_white.webp', 'interfaces/auidomididev_black.webp');
}

export function getThemeNoDeviceImage() {
  return pickThemeAsset('interfaces/nodevice2_white.webp', 'interfaces/nodevice2_black.webp');
}

export function resolveThemeImage(imgPath) {
  if (!imgPath) return getThemePedalImage();
  if (imgPath.startsWith('data:') || imgPath.startsWith('blob:') || imgPath.startsWith('http:') || imgPath.startsWith('https:')) {
    return imgPath;
  }
  return isLightTheme()
    ? imgPath.replace(/_black\.(webp|png|jpg)$/i, '_white.$1')
    : imgPath.replace(/_white\.(webp|png|jpg)$/i, '_black.$1');
}

export function resolveBrandLogo(logoPath) {
  if (!logoPath) return '';
  if (isLightTheme()) {
    return logoPath.replace(/-white\.svg$/i, '.svg').replace(/-black\.svg$/i, '.svg');
  }
  return logoPath.replace(/-black\.svg$/i, '.svg').replace(/\.svg$/i, '-white.svg');
}

export function getBlackBrandLogo(logoPath) {
  if (!logoPath) return '';
  return logoPath.replace(/-white\.svg$/i, '.svg').replace(/\.svg$/i, '-black.svg');
}

/**
 * ABDAudioLab - i18n Helper
 * Proporciona acceso reactivo a las traducciones del motor oficial de ABDShared.
 */

export function t(key, fallback = '') {
  if (typeof window !== 'undefined' && window.__audiolab_i18n && typeof window.__audiolab_i18n.t === 'function') {
    const translated = window.__audiolab_i18n.t(key);
    if (translated && translated !== key) {
      return translated;
    }
  }
  return fallback || key;
}

export function getCurrentLocale() {
  if (typeof window !== 'undefined' && window.__audiolab_i18n && typeof window.__audiolab_i18n.getLocale === 'function') {
    return window.__audiolab_i18n.getLocale();
  }
  return 'es';
}

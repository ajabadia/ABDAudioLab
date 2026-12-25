/**
 * Icon Loader Utility
 * Loads SVG icons from ABDShared Assets/icons and returns them as HTML strings
 * All icons are monochrome and use currentColor for stroke/fill to inherit CSS color
 */

import { ICON_MAP } from './iconMap.js';

export { ICON_MAP };

const ICON_BASE_PATH = '@assets/icons/';

// Cache for loaded icons
const iconCache = new Map();

/**
 * Load an SVG icon from the assets folder
 * @param {string} iconName - Name of the icon file (without .svg extension)
 * @param {Object} options - Optional styling options
 * @param {number} options.width - Width in pixels
 * @param {number} options.height - Height in pixels
 * @param {string} options.className - Additional CSS classes
 * @returns {Promise<string>} HTML string of the SVG icon
 */
export async function loadIcon(iconName, options = {}) {
  const cacheKey = `${iconName}_${JSON.stringify(options)}`;

  if (iconCache.has(cacheKey)) {
    return iconCache.get(cacheKey);
  }

  try {
    const response = await fetch(`${ICON_BASE_PATH}${iconName}.svg`);
    if (!response.ok) {
      throw new Error(`Failed to load icon: ${iconName}`);
    }
    const svgText = await response.text();

    // Parse the SVG to modify attributes
    const parser = new DOMParser();
    const doc = parser.parseFromString(svgText, 'image/svg+xml');
    const svg = doc.querySelector('svg');

    if (!svg) {
      throw new Error(`Invalid SVG: ${iconName}`);
    }

    if (options.width) {
      svg.setAttribute('width', options.width);
    }
    if (options.height) {
      svg.setAttribute('height', options.height);
    }

    if (options.className) {
      const existingClass = svg.getAttribute('class') || '';
      svg.setAttribute('class', `${existingClass} ${options.className}`.trim());
    }

    // Ensure stroke/fill use currentColor for CSS inheritance
    const elements = svg.querySelectorAll('*');
    elements.forEach(el => {
      if (el.hasAttribute('stroke') && el.getAttribute('stroke') !== 'none' && !el.getAttribute('stroke').includes('currentColor')) {
        const stroke = el.getAttribute('stroke');
        if (!stroke.includes('var(') && stroke !== 'currentColor') {
          el.setAttribute('stroke', 'currentColor');
        }
      }
      if (el.hasAttribute('fill') && el.getAttribute('fill') !== 'none' && !el.getAttribute('fill').includes('currentColor')) {
        const fill = el.getAttribute('fill');
        if (!fill.includes('var(') && fill !== 'currentColor') {
          el.setAttribute('fill', 'currentColor');
        }
      }
    });

    if (options.width) svg.removeAttribute('width');
    if (options.height) svg.removeAttribute('height');

    const result = svg.outerHTML;
    iconCache.set(cacheKey, result);
    return result;
  } catch (error) {
    console.warn(`Failed to load icon ${iconName}:`, error);
    return getFallbackIcon(options);
  }
}

/**
 * Synchronous version using a preloaded icon map
 */
export function getIcon(iconName, options = {}) {
  return loadIcon(iconName, options);
}

/**
 * Fallback icon when loading fails
 */
function getFallbackIcon(options = {}) {
  const width = options.width || 16;
  const height = options.height || 16;
  const className = options.className ? `class="${options.className}"` : '';
  return `<svg ${className} width="${width}" height="${height}" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2" stroke="currentColor" stroke-width="2"/><path d="M9 9h6v6H9z" fill="currentColor"/></svg>`;
}

/**
 * Preload multiple icons at once
 */
export async function preloadIcons(iconNames) {
  await Promise.all(iconNames.map(name => loadIcon(name)));
}

/**
 * Create an icon element that can be inserted directly into the DOM
 */
export async function createIconElement(iconName, options = {}) {
  const html = await loadIcon(iconName, options);
  const template = document.createElement('template');
  template.innerHTML = html.trim();
  return template.content.firstElementChild;
}

export default {
  loadIcon,
  getIcon,
  preloadIcons,
  createIconElement,
  ICON_MAP
};

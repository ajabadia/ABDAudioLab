import { STORAGE_KEY_USER_RECIPES } from './constants.js';
import { FILTERS_AND_AIRA_PRESETS } from './masterPresetsFiltersAira.js';
import { AIRA_MODS_PRESETS } from './masterPresetsAiraMods.js';
import { CZ_MODS_DYN_PRESETS } from './masterPresetsModsDyn.js';

export const MASTER_PRESETS = [
  ...FILTERS_AND_AIRA_PRESETS,
  ...AIRA_MODS_PRESETS,
  ...CZ_MODS_DYN_PRESETS
];

export function loadUserRecipesFromStorage() {
  try {
    if (typeof window === 'undefined' || !window.localStorage) return [];
    const raw = window.localStorage.getItem(STORAGE_KEY_USER_RECIPES);
    if (!raw) return [];
    const list = JSON.parse(raw);
    if (Array.isArray(list)) {
      list.forEach(recipe => {
        if (!recipe || !recipe.typologyId) return;
        recipe.isUserRecipe = true;
        const dName = (recipe.displayName || recipe.recipeName || '').toLowerCase();
        if (!recipe.targetId) {
          if (dName.includes('juno')) {
            recipe.targetId = 'roland_juno106';
            recipe.compatibleDeviceTypes = ['AUTOMATED_MIDI_CC', 'ANALOGUE_SYNTH'];
          } else if (dName.includes('ds-1') || dName.includes('ds1')) {
            recipe.targetId = 'boss_ds1';
            recipe.compatibleDeviceTypes = ['ANALOGUE_PEDAL'];
          }
        }
        const existingIdx = MASTER_PRESETS.findIndex(p => p.typologyId === recipe.typologyId);
        if (existingIdx >= 0) {
          MASTER_PRESETS[existingIdx] = recipe;
        } else {
          MASTER_PRESETS.unshift(recipe);
        }
      });
      return list;
    }
  } catch (err) {
    console.warn('[stage3_data] Failed to load user recipes from localStorage:', err);
  }
  return [];
}

export function saveUserRecipe(recipe) {
  if (!recipe || !recipe.typologyId) return;
  recipe.isUserRecipe = true;
  const existingIdx = MASTER_PRESETS.findIndex(p => p.typologyId === recipe.typologyId);
  if (existingIdx >= 0) {
    MASTER_PRESETS[existingIdx] = recipe;
  } else {
    MASTER_PRESETS.unshift(recipe);
  }

  try {
    if (typeof window !== 'undefined' && window.localStorage) {
      const userRecipes = MASTER_PRESETS.filter(p => p.isUserRecipe || p.isUserPreset || p.category === 'UserRecipes');
      window.localStorage.setItem(STORAGE_KEY_USER_RECIPES, JSON.stringify(userRecipes));
    }
  } catch (err) {
    console.warn('[stage3_data] Failed to save user recipe to localStorage:', err);
  }
}

if (typeof window !== 'undefined' && window.localStorage) {
  loadUserRecipesFromStorage();
}

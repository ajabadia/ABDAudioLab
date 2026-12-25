/**
 * HardwareControlRenderer & OperatorCardsContainer
 * Faithful JavaScript/SVG mirror of C++ native:
 * - src/gui/HardwareControlRenderer.cpp
 * - src/gui/HardwareControlRenderer.h
 * - src/gui/OperatorCardsContainerComponent.cpp
 * - src/gui/OperatorCardsContainerComponent.h
 *
 * Strict specifications:
 * - Zero emojis (clean SVGs, semantic badges and typography).
 * - Exact vector fidelity for Knob, Slider, JackPort, Button, and RotarySwitch.
 * - Dynamic layout:
 *     1 control  -> Dual card view (large control + telemetry card)
 *     2 controls -> Side-by-side cards
 *     >=3 controls -> Horizontally scrollable micro-card grid + selected telemetry card
 */

export { normalizeParamStep, getTargetValueBadge } from './hardware/controlNormalize.js';
export { renderKnobSvg, renderSwitchSvg } from './hardware/rotaryControlsSvg.js';
export {
  renderSliderSvg,
  renderJackPortSvg,
  renderButtonSvg,
  renderControlVisual
} from './hardware/linearControlsSvg.js';
export { renderOperatorCardsContainer } from './hardware/operatorCardsLayout.js';

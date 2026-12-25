/**
 * HTML & SVG templates for VirtualKeyboardDrawer.
 */

export function getChevronUpSvg() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="18 15 12 9 6 15"></polyline></svg>`;
}

export function getChevronDownSvg() {
  return `<svg width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round"><polyline points="6 9 12 15 18 9"></polyline></svg>`;
}

export function buildKeyboardDrawerHtml(isExpanded) {
  return `
    <!-- Collapsible Top Handle Bar -->
    <div class="kbd-drawer-handle" id="kbdDrawerHandle">
      <div class="kbd-handle-left">
        <button id="kbdExpandToggleBtn" type="button" class="kbd-toggle-chevron-btn" title="Toggle Virtual MIDI Keyboard (Ctrl+K)">
          ${isExpanded ? getChevronDownSvg() : getChevronUpSvg()}
        </button>
        <button id="kbdHeaderTitleBtn" type="button" class="kbd-title-btn">
          <span class="kbd-title-text">Virtual MIDI Keyboard</span>
          <span class="kbd-title-badge">ABDShared</span>
        </button>
        <span id="kbdActiveNotePill" class="kbd-note-pill">IDLE</span>
      </div>

      <div class="kbd-handle-right">
        <!-- Octave Controls -->
        <div class="kbd-control-group">
          <button id="abdKbdOctDown" type="button" class="kbd-mini-btn" title="Octave Down (Shift+Z / Down Arrow)">OCT &minus;</button>
          <span id="abdKbdLedDown" class="kbd-octave-led"></span>
          <span id="kbdOctaveDisplay" class="kbd-octave-pill">OCT 0</span>
          <span id="abdKbdLedUp" class="kbd-octave-led"></span>
          <button id="abdKbdOctUp" type="button" class="kbd-mini-btn" title="Octave Up (Shift+X / Up Arrow)">OCT +</button>
        </div>

        <!-- Sustain Pedal -->
        <button id="abdKbdSustainBtn" type="button" class="kbd-mini-btn" title="Sustain Pedal (Ctrl+Space)">
          SUSTAIN
        </button>

        <!-- Panic Button -->
        <button id="abdKbdPanicBtn" type="button" class="kbd-mini-btn kbd-btn-danger" title="Panic - All Notes Off (Ctrl+Q)">
          PANIC
        </button>
      </div>
    </div>

    <!-- Drawer Content: Wheels + Keys -->
    <div class="kbd-drawer-content" id="kbdDrawerContent">
      <div class="kbd-wheels-wrapper">
        <div id="abdKbdPitchWheel" class="kbd-wheel-container"></div>
        <div id="abdKbdModWheel" class="kbd-wheel-container"></div>
      </div>
      <div id="piano-keyboard" class="kbd-keybed-container"></div>
    </div>
  `;
}

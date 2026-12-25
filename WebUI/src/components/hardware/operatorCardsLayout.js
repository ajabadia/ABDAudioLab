/**
 * Operator Cards Container layout renderer matching OperatorCardsContainerComponent.cpp.
 */
import { normalizeParamStep, getTargetValueBadge, getProtocolBadgeHtml } from './controlNormalize.js';
import { renderControlVisual } from './linearControlsSvg.js';

function renderSingleControlLayout(ps, promptMessage, containerId) {
  const badge = getTargetValueBadge(ps);
  const pct = Math.round(ps.normalizedValue * 100);
  const isSlider = ps.controlType === 'Slider';

  return `
    <div id="${containerId}" class="operator-cards-container dual-layout" style="display:flex; gap:16px; align-items:stretch; padding:12px 16px; width:100%; box-sizing:border-box;">
      <div class="control-card-single" style="width:${isSlider ? '160px' : '180px'}; min-width:${isSlider ? '160px' : '180px'}; min-height:${isSlider ? '270px' : '220px'}; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); padding:12px 10px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; gap:6px;">
        <div style="font-size:11px; font-weight:800; color:var(--color-text-main); text-transform:uppercase; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%;">
          ${ps.paramName}
        </div>
        <div style="flex:1; display:flex; align-items:center; justify-content:center; width:100%; padding:4px 0;">
          ${isSlider ? renderControlVisual(ps, 80, 180, false) : renderControlVisual(ps, 100, 100, false)}
        </div>
        <div style="display:flex; flex-direction:column; align-items:center; gap:4px; width:100%; padding-top:2px;">
          ${getProtocolBadgeHtml(ps)}
          <div style="padding:2.5px 8px; border-radius:6px; background:rgba(0,0,0,0.38); border:1px solid var(--color-panel-border); font-size:11px; font-weight:800; color:${badge.color}; font-family:var(--font-mono, monospace); text-align:center; width:calc(100% - 6px); box-sizing:border-box;">
            ${pct}% <span style="font-size:9.5px; opacity:0.8; font-weight:500;">(${ps.normalizedValue.toFixed(3)})</span>
          </div>
          <div style="font-size:9.5px; font-weight:600; color:var(--color-text-dim); text-align:center;">
            Paso ${ps.stepIndex + 1} de ${ps.totalSteps}
          </div>
        </div>
      </div>

      <div class="telemetry-card" style="flex:1; background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); padding:14px 18px; display:flex; flex-direction:column; justify-content:center; gap:8px;">
        <div style="font-size:10px; font-weight:800; color:var(--color-accent); text-transform:uppercase; letter-spacing:0.5px;">
          Parameter Telemetry &amp; Specification
        </div>
        <div style="font-size:14px; font-weight:800; color:var(--color-text-main); text-transform:uppercase;">
          ${ps.paramName} <span style="font-weight:600; color:var(--color-text-dim);">[${ps.controlType}]</span>
        </div>
        <div style="font-size:12px; color:var(--color-text-dim);">
          Target: <strong style="color:var(--color-text-main); font-family:var(--font-mono, monospace);">${pct}% (${ps.normalizedValue.toFixed(3)} norm)</strong>
          <span style="margin:0 8px; opacity:0.4;">|</span>
          Range: <span style="color:var(--color-text-main);">${Math.round(ps.minNormalized * 100)}% - ${Math.round(ps.maxNormalized * 100)}%</span>
        </div>
        ${promptMessage ? `<div style="font-size:11.5px; font-style:italic; color:var(--color-text-dim); margin-top:4px; line-height:1.4;">${promptMessage}</div>` : ''}
      </div>
    </div>
  `;
}

export function renderOperatorCardsContainer(rawSteps, promptMessage = '', selectedIndex = 0, containerId = 'operatorCardsContainer') {
  if (!rawSteps || rawSteps.length === 0) {
    return `
      <div id="${containerId}" style="padding:16px; text-align:center; color:var(--color-text-dim); font-size:11px; font-style:italic;">
        No physical parameters defined for this measurement state.
      </div>
    `;
  }

  const steps = rawSteps.map((s, i) => normalizeParamStep(s, i));
  if (steps.length === 1) {
    return renderSingleControlLayout(steps[0], promptMessage, containerId);
  }

  const selIdx = Math.max(0, Math.min(steps.length - 1, selectedIndex));
  const selPs = steps[selIdx];
  const selPct = Math.round(selPs.normalizedValue * 100);
  const hasSliders = steps.some(s => s.controlType === 'Slider');
  const cardW = hasSliders ? 140 : 150;
  const cardMinH = hasSliders ? 265 : 215;

  return `
    <div id="${containerId}" class="operator-cards-container multi-grid-layout" style="display:flex; flex-direction:column; gap:12px; padding:10px 14px; width:100%; box-sizing:border-box;">
      <div style="display:flex; gap:12px; overflow-x:auto; padding-bottom:6px; align-items:stretch;">
        ${steps.map((ps, i) => {
          const isSelected = i === selIdx;
          const badge = getTargetValueBadge(ps);
          const isSlider = ps.controlType === 'Slider';
          const pct = Math.round(ps.normalizedValue * 100);

          return `
            <div data-param-card-idx="${i}" role="button" tabindex="0" style="width:${cardW}px; min-width:${cardW}px; min-height:${cardMinH}px; background:${isSelected ? 'var(--color-accent-dim)' : 'var(--color-panel-surface-elevated)'}; border:1.5px solid ${isSelected ? 'var(--color-accent)' : 'var(--color-panel-border)'}; border-radius:var(--radius-md); padding:10px 8px; display:flex; flex-direction:column; align-items:center; justify-content:space-between; cursor:pointer; transition:border-color 0.15s, transform 0.1s; box-sizing:border-box;">
              <div style="font-size:10px; font-weight:800; color:${isSelected ? 'var(--color-accent)' : 'var(--color-text-main)'}; text-transform:uppercase; text-align:center; white-space:nowrap; overflow:hidden; text-overflow:ellipsis; width:100%;">
                ${ps.paramName}
              </div>
              <div style="flex:1; display:flex; align-items:center; justify-content:center; width:100%; padding:4px 0;">
                ${isSlider ? renderControlVisual(ps, 76, 170, false) : renderControlVisual(ps, 82, 82, false)}
              </div>
              <div style="display:flex; flex-direction:column; align-items:center; gap:4px; width:100%; padding-top:2px;">
                ${getProtocolBadgeHtml(ps)}
                <div style="padding:2.5px 8px; border-radius:6px; background:rgba(0,0,0,0.38); border:1px solid var(--color-panel-border); font-size:11px; font-weight:800; color:${badge.color}; font-family:var(--font-mono, monospace); text-align:center; width:calc(100% - 4px); box-sizing:border-box;">
                  ${pct}% <span style="font-size:9.5px; opacity:0.8; font-weight:500;">(${ps.normalizedValue.toFixed(3)})</span>
                </div>
                <div style="font-size:9.5px; font-weight:600; color:var(--color-text-dim); text-align:center;">
                  Paso ${ps.stepIndex + 1} de ${ps.totalSteps}
                </div>
              </div>
            </div>
          `;
        }).join('')}
      </div>

      <div class="selected-param-telemetry" style="background:var(--color-panel-surface-elevated); border:1px solid var(--color-panel-border); border-radius:var(--radius-md); padding:10px 16px; display:flex; flex-direction:column; gap:4px;">
        <div style="font-size:10px; font-weight:800; color:var(--color-accent); text-transform:uppercase; letter-spacing:0.5px;">
          Selected Parameter Telemetry &amp; Specifications [${selIdx + 1}/${steps.length}]
        </div>
        <div style="font-size:13px; font-weight:800; color:var(--color-text-main); text-transform:uppercase;">
          ${selPs.paramName} <span style="font-weight:600; color:var(--color-text-dim);">[${selPs.controlType}]</span>
        </div>
        <div style="font-size:11.5px; color:var(--color-text-dim);">
          Target Value: <strong style="color:var(--color-text-main); font-family:var(--font-mono, monospace);">${selPct}% (${selPs.normalizedValue.toFixed(3)} norm)</strong>
          <span style="margin:0 8px; opacity:0.4;">|</span>
          Target Range: <span style="color:var(--color-text-main);">${Math.round(selPs.minNormalized * 100)}% - ${Math.round(selPs.maxNormalized * 100)}%</span>
        </div>
        ${promptMessage ? `<div style="font-size:11px; font-style:italic; color:var(--color-text-dim); margin-top:2px;">${promptMessage}</div>` : ''}
      </div>
    </div>
  `;
}

import { t } from '../../locales/i18nHelper.js';
import { renderObjectiveOptions } from './classicIcons.js';

export function renderRecipeAndReadinessHtml(ctx, { totalPointsCount, activeTestsCount, assistanceLevel, acqMode, activeTest }) {
  const { isSessionRunning } = ctx;
  return `
    <div class="stage3-recipe-bar">
      <div class="stage3-recipe-left">
        <span class="stage3-recipe-chip">${t('audiolab.stage4Acquisition.classic.targetPrefix', 'TARGET:')} <strong>${ctx.targetDisplayName}</strong></span>
        <label for="selMeasurementObjective" class="stage3-recipe-label">${t('audiolab.stage4Acquisition.classic.objectiveLabel', 'OBJECTIVE / RECIPE:')}</label>
        <select id="selMeasurementObjective" class="stage3-recipe-select" title="${t('audiolab.stage4Acquisition.classic.objectiveSelectTitle', 'Choose physical measurement objective or acoustic model template')}">
          ${renderObjectiveOptions(ctx, ctx.currentSelectedObjective)}
        </select>
        <button id="btnLoadSelectedObjective" type="button" class="btn btn-primary btn-sm" ${isSessionRunning ? 'disabled' : ''} title="${t('audiolab.stage4Acquisition.classic.btnLoadObjectiveTooltip', 'Apply selected objective to primary measurement test')}">
          ${t('audiolab.stage4Acquisition.classic.btnLoadObjective', 'Load Objective')}
        </button>
        <button id="btnAddObjectiveToQueue" type="button" class="btn btn-outline btn-sm" ${isSessionRunning ? 'disabled' : ''} title="${t('audiolab.stage4Acquisition.classic.btnAddObjectiveQueueTooltip', 'Add this objective as an additional test battery to the queue')}">
          ${t('audiolab.stage4Acquisition.classic.btnAddObjectiveQueue', '+ Add to Queue')}
        </button>
        <button id="btnImportRecipeJson" type="button" class="btn btn-outline btn-sm" ${isSessionRunning ? 'disabled' : ''} title="${t('audiolab.stage4Acquisition.classic.btnImportRecipeTooltip', 'Import abd.measurement-recipe or campaign takes JSON')}">
          ${t('audiolab.stage4Acquisition.classic.btnImportRecipe', 'Importar JSON...')}
        </button>
        <input id="fileImportRecipeJson" type="file" accept=".json,application/json" style="display:none;" />
      </div>
      <div style="display:flex; align-items:center; gap:4px;" title="Nivel de asistencia sobre el mismo ExperimentPlan canonico (ADR-001)">
        <span style="font-size:10px; font-weight:700; color:var(--color-text-dim); margin-right:4px;">ASISTENCIA:</span>
        <button type="button" data-level="Quick" class="btn btn-xs btn-assistance-level ${assistanceLevel === 'Quick' ? 'btn-primary' : 'btn-outline'}">Rapido</button>
        <button type="button" data-level="Configurable" class="btn btn-xs btn-assistance-level ${assistanceLevel === 'Configurable' ? 'btn-primary' : 'btn-outline'}">Configurable</button>
        <button type="button" data-level="Advanced" class="btn btn-xs btn-assistance-level ${assistanceLevel === 'Advanced' ? 'btn-primary' : 'btn-outline'}">Avanzado</button>
      </div>
    </div>

    <div id="stage4ReadinessStrip" style="display:flex; align-items:center; justify-content:space-between; gap:12px; min-height:32px; padding:4px 12px; margin-bottom:6px; background:var(--color-panel-surface); border:1px solid var(--color-panel-border); border-radius:var(--radius-sm); font-size:11px; color:var(--color-text-dim);">
      <span>
        ${t('audiolab.stage4Acquisition.classic.readinessPoints', 'Puntos totales:')} <strong style="color:var(--color-text-main); font-family:var(--font-mono, monospace);">${totalPointsCount}</strong>
        <span style="margin:0 6px;">|</span>
        ${t('audiolab.stage4Acquisition.classic.readinessTests', 'Pruebas activas:')} <strong style="color:var(--color-text-main); font-family:var(--font-mono, monospace);">${activeTestsCount}</strong>
      </span>
      <span style="color:${totalPointsCount === 0 ? 'var(--color-warning)' : (window.__ABDAudioLab_signalPathVerified__ ? 'var(--color-accent)' : 'var(--color-text-dim)')}; font-weight:600;">
        ${totalPointsCount === 0
          ? t('audiolab.stage4Acquisition.classic.readinessEmptyQueue', 'La cola está vacía: pulsa Load Objective o + Add to Queue')
          : (window.__ABDAudioLab_signalPathVerified__
            ? t('audiolab.stage4Acquisition.classic.readinessSignalOk', 'Ruta de señal verificada y lista para medir')
            : t('audiolab.stage4Acquisition.classic.readinessVerifyHint', 'Recomendado: pulsa Check Signal Path antes de iniciar'))}
      </span>
    </div>

    ${assistanceLevel === 'Advanced' ? `
      <div id="advancedCanonicalPlanStrip" style="display:flex; align-items:center; justify-content:space-between; gap:10px; padding:4px 12px; margin-bottom:6px; background:rgba(0, 195, 255, 0.06); border:1px solid rgba(0, 195, 255, 0.25); border-radius:var(--radius-sm); font-size:10.5px; color:var(--color-text-dim); font-family:var(--font-mono, monospace);">
        <span>Plan: <strong style="color:var(--color-text-main);">${totalPointsCount > 0 ? 'Measurement (Certificable)' : 'Sin puntos'}</strong> | Check Path: <strong style="color:var(--color-warning);">Exploration (No certificable)</strong></span>
        <span>AnalysisPolicy: <strong style="color:var(--color-accent);">${activeTest?.analysisPolicy || 'CanonicalV1'}</strong> | Mode: <strong>${acqMode}</strong> | Tests: <strong>${activeTestsCount}</strong> (${totalPointsCount} pts)</span>
      </div>
    ` : ''}
  `;
}

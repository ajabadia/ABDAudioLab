import { renderPlotterContent } from './classicPlotterModMatrix.js';

export function bindQueueAndTabEvents(ctx) {
  const { container, suiteQueue, onActionTriggered, onNavigateToParams } = ctx;

  container.querySelectorAll('[data-tab-id]').forEach(btn => {
    btn.addEventListener('click', (e) => {
      ctx.activeTab = e.currentTarget.dataset.tabId;
      window.__ABDAudioLab_activeTab__ = ctx.activeTab;

      container.querySelectorAll('[data-tab-id]').forEach(b => {
        b.classList.toggle('active', b.dataset.tabId === ctx.activeTab);
      });

      const controlsEl = container.querySelector('.stage3-plotter-controls');
      if (controlsEl) {
        controlsEl.innerHTML = ctx.activeTab === 'Mountains3D' ? `
          <select id="sel3dPalette" style="padding:2px 6px; font-size:9.5px; font-weight:700; background:var(--color-bg-base); border:1px solid var(--color-panel-border); border-radius:4px; color:var(--color-text-main);">
            <option value="RetroEmerald" ${ctx.activePalette === 'RetroEmerald' ? 'selected' : ''}>Emerald</option>
            <option value="ThermalFire" ${ctx.activePalette === 'ThermalFire' ? 'selected' : ''}>Fire</option>
            <option value="NordicFrost" ${ctx.activePalette === 'NordicFrost' ? 'selected' : ''}>Frost</option>
          </select>
        ` : '';
        controlsEl.querySelector('#sel3dPalette')?.addEventListener('change', (ev) => {
          ctx.activePalette = ev.target.value;
          const cm = container.querySelector('#plotterCanvasMount');
          if (cm) cm.innerHTML = renderPlotterContent(ctx);
        });
      }

      const canvasMount = container.querySelector('#plotterCanvasMount');
      if (canvasMount) canvasMount.innerHTML = renderPlotterContent(ctx);
      else ctx.render();
    });
  });

  container.querySelector('#sel3dPalette')?.addEventListener('change', (e) => {
    ctx.activePalette = e.target.value;
    const canvasMount = container.querySelector('#plotterCanvasMount');
    if (canvasMount) canvasMount.innerHTML = renderPlotterContent(ctx);
    else ctx.render();
  });

  container.querySelectorAll('[data-act]').forEach(el => {
    el.addEventListener('click', (e) => {
      const act = e.currentTarget.dataset.act;
      const tIdx = parseInt(e.currentTarget.dataset.tidx, 10);
      const pIdx = parseInt(e.currentTarget.dataset.pidx, 10);

      if (act === 'select-test') {
        if (ctx.activeTestIndex !== tIdx) {
          ctx.activeTestIndex = tIdx;
          window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
          ctx.render();
        }
        return;
      }

      e.stopPropagation();

      if (act === 'toggle-expand') {
        suiteQueue[tIdx].isExpanded = !suiteQueue[tIdx].isExpanded;
        ctx.render();
      } else if (act === 'select-all-pts') {
        if (suiteQueue[tIdx]?.points) {
          suiteQueue[tIdx].points.forEach(p => { p.isSelected = true; });
          ctx.notifySuiteUpdate();
          ctx.render();
        }
      } else if (act === 'deselect-all-pts') {
        if (suiteQueue[tIdx]?.points) {
          suiteQueue[tIdx].points.forEach(p => { p.isSelected = false; });
          ctx.notifySuiteUpdate();
          ctx.render();
        }
      } else if (act === 'reset-all-pts') {
        if (suiteQueue[tIdx]?.points) {
          suiteQueue[tIdx].points.forEach(p => { p.status = 'QUEUED'; p.isSelected = false; });
          suiteQueue[tIdx].status = 'QUEUED';
          ctx.notifySuiteUpdate();
          ctx.render();
        }
      } else if (act === 'remix-selected-pts') {
        onActionTriggered?.('reMeasureSelected', { testIndex: tIdx });
      } else if (act === 'view-pt') {
        if (e.shiftKey || e.ctrlKey) {
          if (suiteQueue[tIdx]?.points?.[pIdx]) {
            suiteQueue[tIdx].points[pIdx].isSelected = !suiteQueue[tIdx].points[pIdx].isSelected;
            ctx.render();
          }
          return;
        }
        ctx.selectedPoint = { testIndex: tIdx, pointIndex: pIdx };
        ctx.selectedParamIndex = 0;
        ctx.render();
        onActionTriggered?.('inspectPoint', { testIndex: tIdx, pointIndex: pIdx });
      } else if (act === 'play-pt-audio') {
        window.__JUCE__?.backend?.emitEvent('nativeEvent', { action: 'playTakeAudio', testIndex: tIdx, pointIndex: pIdx });
      } else if (act === 'select-pt') {
        suiteQueue[tIdx].points[pIdx].isSelected = e.currentTarget.checked;
        ctx.render();
      } else if (act === 'remix-pt') {
        onActionTriggered?.('reMeasurePoint', { testIndex: tIdx, pointIndex: pIdx });
      } else if (act === 'trash-pt') {
        suiteQueue[tIdx].points[pIdx].status = 'QUEUED';
        suiteQueue[tIdx].points[pIdx].isSelected = false;
        ctx.notifySuiteUpdate();
        ctx.render();
      } else if (act === 'repeat-test') {
        onActionTriggered?.('repeatTest', { testIndex: tIdx });
      } else if (act === 'edit-test') {
        onNavigateToParams?.(tIdx);
      } else if (act === 'duplicate-test') {
        const clone = JSON.parse(JSON.stringify(suiteQueue[tIdx]));
        clone.id = `test_${Date.now()}`;
        clone.title = `Copy of ${clone.title}`;
        suiteQueue.splice(tIdx + 1, 0, clone);
        ctx.notifySuiteUpdate();
        ctx.render();
      } else if (act === 'delete-test') {
        suiteQueue.splice(tIdx, 1);
        if (ctx.activeTestIndex >= suiteQueue.length) {
          ctx.activeTestIndex = Math.max(0, suiteQueue.length - 1);
          window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
        }
        if (ctx.selectedPoint) {
          if (ctx.selectedPoint.testIndex === tIdx) ctx.selectedPoint = null;
          else if (ctx.selectedPoint.testIndex > tIdx) ctx.selectedPoint.testIndex--;
        }
        ctx.notifySuiteUpdate();
        ctx.render();
      }
    });
  });

  const btnPlayTake = container.querySelector('#btnPlayTakeAudio');
  if (btnPlayTake && ctx.selectedPoint) {
    btnPlayTake.addEventListener('click', () => {
      const ptIdx = ctx.selectedPoint.pointIndex;
      const testIdx = ctx.selectedPoint.testIndex;
      btnPlayTake.innerHTML = `■ Loading Take...`;
      window.__JUCE__?.backend?.emitEvent('nativeEvent', { action: 'playTakeAudio', testIndex: testIdx, pointIndex: ptIdx });
      setTimeout(() => {
        if (btnPlayTake) btnPlayTake.innerHTML = `Listen Take Audio (#${ptIdx + 1})`;
      }, 3000);
    });
  }

  container.querySelector('#btnCloseInspector')?.addEventListener('click', () => {
    ctx.selectedPoint = null;
    ctx.selectedParamIndex = 0;
    ctx.render();
  });

  container.querySelector('#btnClearQueue')?.addEventListener('click', () => {
    suiteQueue.length = 0;
    ctx.activeTestIndex = 0;
    window.__ABDAudioLab_activeTestIndex__ = 0;
    ctx.selectedPoint = null;
    ctx.notifySuiteUpdate();
    ctx.render();
  });
}

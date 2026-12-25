import { renderOperatorCardsContainer } from '../../components/hardwareControls.js';
import { buildControlStepsForPoint } from './classicQueue.js';

export function bindSplitterAndCardEvents(ctx) {
  const { container, suiteQueue, onActionTriggered } = ctx;
  const splitterEl = container.querySelector('#centerSplitterBar');
  const queueModule = container.querySelector('#queueModule');

  if (splitterEl && queueModule) {
    splitterEl.addEventListener('mousedown', (e) => {
      if (ctx.centerSplitMode !== 'Balanced') return;
      e.preventDefault();
      ctx.isDraggingSplitter = true;
      splitterEl.classList.add('is-dragging');
      document.body.style.cursor = 'row-resize';
      document.body.style.userSelect = 'none';

      const startY = e.clientY;
      const startQueueH = queueModule.getBoundingClientRect().height;

      const onMouseMove = (moveEvt) => {
        if (!ctx.isDraggingSplitter) return;
        const deltaY = moveEvt.clientY - startY;
        const containerH = container.getBoundingClientRect().height;
        const queueListEl = queueModule.querySelector('#queueListContainer');
        const queueToolbarEl = queueModule.querySelector('.stage3-queue-toolbar');
        const toolbarH = queueToolbarEl ? queueToolbarEl.offsetHeight : 38;
        const tasksContentH = queueListEl ? (toolbarH + queueListEl.scrollHeight + 4) : 9999;
        const maxAllowedByContainer = Math.max(140, containerH - 180);
        const maxQueueH = Math.max(140, Math.min(maxAllowedByContainer, tasksContentH));
        const newH = Math.max(140, Math.min(maxQueueH, startQueueH + deltaY));

        ctx.balancedQueueH = newH;
        window.__ABDAudioLab_queueH__ = newH;
        queueModule.style.height = `${newH}px`;
      };

      const onMouseUp = () => {
        if (ctx.isDraggingSplitter) {
          ctx.isDraggingSplitter = false;
          splitterEl.classList.remove('is-dragging');
          document.body.style.cursor = '';
          document.body.style.userSelect = '';
          window.removeEventListener('mousemove', onMouseMove);
          window.removeEventListener('mouseup', onMouseUp);
        }
      };

      window.addEventListener('mousemove', onMouseMove);
      window.addEventListener('mouseup', onMouseUp);
    });

    splitterEl.addEventListener('dblclick', () => {
      const queueListEl = queueModule.querySelector('#queueListContainer');
      const queueToolbarEl = queueModule.querySelector('.stage3-queue-toolbar');
      const toolbarH = queueToolbarEl ? queueToolbarEl.offsetHeight : 38;
      const tasksContentH = queueListEl ? (toolbarH + queueListEl.scrollHeight + 4) : 9999;
      ctx.balancedQueueH = Math.min(260, tasksContentH);
      window.__ABDAudioLab_queueH__ = ctx.balancedQueueH;
      ctx.centerSplitMode = 'Balanced';
      window.__ABDAudioLab_centerSplitMode__ = 'Balanced';
      ctx.render();
    });

    if (ctx.centerSplitMode === 'Balanced') {
      const qList = queueModule.querySelector('#queueListContainer');
      const qTool = queueModule.querySelector('.stage3-queue-toolbar');
      if (qList && qTool) {
        const tasksContentH = qTool.offsetHeight + qList.scrollHeight + 4;
        if (ctx.balancedQueueH > tasksContentH) {
          ctx.balancedQueueH = Math.max(140, tasksContentH);
          window.__ABDAudioLab_queueH__ = ctx.balancedQueueH;
          queueModule.style.height = `${ctx.balancedQueueH}px`;
        }
      }
    }
  }

  container.querySelectorAll('[data-param-card-idx]').forEach(card => {
    card.addEventListener('click', (e) => {
      const idx = parseInt(e.currentTarget.dataset.paramCardIdx, 10);
      if (!isNaN(idx) && idx !== ctx.selectedParamIndex) {
        ctx.selectedParamIndex = idx;
        const mount = container.querySelector('#inspectorCardsMount');
        if (mount && ctx.selectedPoint) {
          const test = suiteQueue[ctx.selectedPoint.testIndex];
          const pt = test.points[ctx.selectedPoint.pointIndex];
          const steps = buildControlStepsForPoint(test, pt);
          const testDisplayName = test.recipeName || test.title || 'Parameter Profile';
          const promptMsg = `Current State: Point #${pt.index}/${pt.total} (${pt.posPct.toFixed(1)}% Position) — ${testDisplayName}`;
          mount.innerHTML = renderOperatorCardsContainer(steps, promptMsg, ctx.selectedParamIndex, 'inspectorCardsContainer');
          ctx.bindAllEvents();
        }
      }
    });
  });

  const btnPromote = container.querySelector('#btnPromoteRecipe');
  if (btnPromote) {
    btnPromote.addEventListener('click', () => {
      if (typeof onActionTriggered === 'function') onActionTriggered('promoteToRecipe');
    });
  }

  container.querySelectorAll('.btn-assistance-level').forEach(btn => {
    btn.addEventListener('click', (e) => {
      const nextLevel = e.currentTarget.getAttribute('data-level');
      if (nextLevel === 'Quick' || nextLevel === 'Configurable' || nextLevel === 'Advanced') {
        try { window.localStorage?.setItem('abdaudiolab_assistance_level', nextLevel); } catch (_) {}
        ctx.render();
      }
    });
  });
}

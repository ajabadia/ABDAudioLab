import { ICONS } from './classicIcons.js';

export function bindTransportEvents(ctx) {
  const { container, suiteQueue, targetInfo, onActionTriggered } = ctx;
  const activeTest = suiteQueue[ctx.activeTestIndex] || suiteQueue[1] || suiteQueue[0];
  const isManualTarget = !!(activeTest && (activeTest.isManual || (targetInfo && !targetInfo.midi && !targetInfo.isPlugin)));
  const runningPoint = activeTest && activeTest.points ? activeTest.points.find(p => p.status === 'IN_PROGRESS') : null;
  const isWaitingOperator = (ctx.isSessionRunning || (activeTest && activeTest.status === 'RUNNING')) && isManualTarget && runningPoint !== null;
  const selectedPointsCount = suiteQueue.reduce((acc, item) => acc + (item.points ? item.points.filter(p => p.isSelected).length : 0), 0);

  const btnStart = container.querySelector('#btnStartRun');
  if (btnStart) {
    btnStart.addEventListener('click', () => {
      if (isWaitingOperator && runningPoint) {
        onActionTriggered?.('confirmOperatorStep', { testIndex: ctx.activeTestIndex, pointIndex: (runningPoint.index || 1) - 1 });
        return;
      }

      let targetIdx = ctx.activeTestIndex;
      if (targetIdx === 0 && suiteQueue.length > 1 && suiteQueue[0].status === 'COMPLETED') {
        targetIdx = 1;
        ctx.activeTestIndex = 1;
        window.__ABDAudioLab_activeTestIndex__ = ctx.activeTestIndex;
      }

      const curTest = suiteQueue[targetIdx];
      if (curTest?.points && curTest.points.every(p => p.status === 'COMPLETED')) {
        curTest.points.forEach(p => { p.status = 'QUEUED'; p.isSelected = false; });
        curTest.status = 'QUEUED';
      }

      if (ctx.isPaused) {
        ctx.isPaused = false;
        onActionTriggered?.('resumeAcquisition');
        ctx.render();
        return;
      }

      if (selectedPointsCount > 0) {
        onActionTriggered?.('reMeasureSelected', { testIndex: targetIdx });
        return;
      }

      ctx.isSessionRunning = true;
      ctx.isPaused = false;
      if (curTest) {
        curTest.isExpanded = true;
        curTest.status = 'RUNNING';
        if (curTest.points) {
          if (curTest.points.every(p => p.status === 'COMPLETED')) {
            curTest.points.forEach(p => { p.status = 'QUEUED'; p.isSelected = false; });
          }
          const firstQueued = curTest.points.find(p => p.status === 'QUEUED' || p.status === 'IN_PROGRESS');
          if (firstQueued) {
            firstQueued.status = 'IN_PROGRESS';
            curTest.currentRunningPoint = firstQueued.index;
          } else {
            curTest.points[0].status = 'IN_PROGRESS';
            curTest.currentRunningPoint = 1;
          }
        }
        ctx.notifySuiteUpdate();
      }
      ctx.render();
      onActionTriggered?.('startAcquisition', { testIndex: targetIdx });
    });
  }

  const btnAuto = container.querySelector('#btnAutoRun');
  if (btnAuto) {
    btnAuto.addEventListener('click', () => {
      if (!isManualTarget) onActionTriggered?.('autoRunAcquisition', { testIndex: ctx.activeTestIndex });
    });
  }

  const selMode = container.querySelector('#selAcquisitionMode');
  if (selMode) {
    selMode.addEventListener('change', (e) => {
      const chosen = e.target.value;
      window.__ABDAudioLab_acquisitionMode__ = chosen;
      onActionTriggered?.('setAcquisitionMode', { mode: chosen });
    });
  }

  const opPointIdx = () => runningPoint ? (runningPoint.index - 1) : (ctx.selectedPoint ? ctx.selectedPoint.pointIndex : 0);
  container.querySelector('#btnOperatorAccept')?.addEventListener('click', () => {
    onActionTriggered?.('confirmOperatorStep', { testIndex: ctx.activeTestIndex, pointIndex: opPointIdx() });
  });
  container.querySelector('#btnOperatorRepeat')?.addEventListener('click', () => {
    onActionTriggered?.('repeatOperatorStep', { testIndex: ctx.activeTestIndex, pointIndex: opPointIdx() });
  });
  container.querySelector('#btnOperatorStepBack')?.addEventListener('click', () => {
    onActionTriggered?.('stepBackOperator', { testIndex: ctx.activeTestIndex, pointIndex: opPointIdx() });
  });

  const btnFree = container.querySelector('#btnFreeCapture');
  if (btnFree) {
    btnFree.addEventListener('click', () => {
      btnFree.disabled = true;
      btnFree.innerHTML = `<span style="display:inline-block; width:6px; height:6px; border-radius:50%; background:var(--color-warning); margin-right:4px;" class="pulse"></span>Checking Path...`;
      onActionTriggered?.('checkSignalPath');
    });
  }

  const btnTestPreset = container.querySelector('#btnTestPresetNote');
  if (btnTestPreset) {
    const emitTestNote = (play) => {
      if (window.__JUCE__?.backend) {
        window.__JUCE__.backend.emitEvent('nativeEvent', { action: 'testNote', play, note: 60 });
      } else {
        onActionTriggered?.('testNote', { play, note: 60 });
      }
    };
    btnTestPreset.addEventListener('click', () => {
      const isPlaying = btnTestPreset.classList.contains('active-test-note');
      if (!isPlaying) {
        btnTestPreset.classList.add('active-test-note', 'btn-primary');
        btnTestPreset.classList.remove('btn-outline');
        btnTestPreset.innerHTML = `${ICONS.synth} Playing C4...`;
        emitTestNote(true);
        setTimeout(() => {
          if (btnTestPreset && btnTestPreset.classList.contains('active-test-note')) {
            btnTestPreset.classList.remove('active-test-note', 'btn-primary');
            btnTestPreset.classList.add('btn-outline');
            btnTestPreset.innerHTML = `${ICONS.synth} Test Preset (C4)`;
            emitTestNote(false);
          }
        }, 3500);
      } else {
        btnTestPreset.classList.remove('active-test-note', 'btn-primary');
        btnTestPreset.classList.add('btn-outline');
        btnTestPreset.innerHTML = `${ICONS.synth} Test Preset (C4)`;
        emitTestNote(false);
      }
    });
  }

  container.querySelector('#btnPauseResume')?.addEventListener('click', () => {
    if (!ctx.isSessionRunning) return;
    ctx.isPaused = !ctx.isPaused;
    onActionTriggered?.(ctx.isPaused ? 'pauseAcquisition' : 'resumeAcquisition');
    ctx.render();
  });

  container.querySelector('#btnStopRun')?.addEventListener('click', () => {
    if (!ctx.isSessionRunning) return;
    ctx.isSessionRunning = false;
    ctx.isPaused = false;
    onActionTriggered?.('abortAcquisition');
    ctx.render();
  });
}

export const globalEventsMethods = {
  attachGlobalEvents() {
    document.querySelectorAll('.stepper-item').forEach(item => {
      item.addEventListener('click', (e) => {
        const stageNum = parseInt(item.getAttribute('data-stage'), 10);
        if (!this.isStepAccessible(stageNum)) {
          e.preventDefault();
          e.stopPropagation();
          this.notifyStepLockedReason(stageNum);
          return;
        }
        this.navigateToStage(stageNum);
      });
    });

    const collapseBtn = document.getElementById('sidebarCollapseBtn');
    if (collapseBtn) collapseBtn.addEventListener('click', () => this.toggleSidebar());

    const audioCard = document.getElementById('sidebarAudioDeviceCard');
    if (audioCard) audioCard.addEventListener('click', () => this.openAudioSettings());

    const summaryCard = document.getElementById('sidebarSummaryCard');
    if (summaryCard) summaryCard.addEventListener('click', () => this.navigateToStage(1));

    const kbdBtn = document.getElementById('navVirtualKeyboardBtn');
    if (kbdBtn) {
      kbdBtn.addEventListener('click', (e) => {
        e.stopPropagation();
        this.toggleVirtualKeyboard();
      });
    }

    window.addEventListener('keydown', (e) => {
      if (e.ctrlKey && e.code === 'KeyK') {
        e.preventDefault();
        this.toggleVirtualKeyboard();
      } else if (e.ctrlKey && e.altKey && e.code === 'KeyA') {
        e.preventDefault();
        this.openUniversalABComparator();
      } else if (e.ctrlKey && (e.code === 'Comma' || e.key === ',')) {
        e.preventDefault();
        this.openAiSettingsModal();
      } else if (e.key === 'F1') {
        e.preventDefault();
        this.toggleCopilot();
      }
    });
  }
};

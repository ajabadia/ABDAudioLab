/**
 * Syncs active tab DOM form inputs back into ctx.currentContract.
 */

export function syncFormToContract(ctx) {
  const curVer = ctx.getActiveVersion();
  if (!curVer.isDraft && !ctx.isCustomTarget) return;
  const { overlay, activeTab, currentContract } = ctx;

  if (activeTab === 'general') {
    const disp = overlay.querySelector('#inpDisplayName');
    if (disp) currentContract.displayName = disp.value.trim();
    const devT = overlay.querySelector('#selDeviceType');
    if (devT) currentContract.deviceType = devT.value;
    const br = overlay.querySelector('#inpBrand');
    if (br) currentContract.brand = br.value.trim();
    const desc = overlay.querySelector('#inpDescription');
    if (desc) currentContract.description = desc.value.trim();
    const rn = overlay.querySelector('#inpRoutingNotes');
    if (rn) currentContract.routingNotes = rn.value.trim();
    const pr = overlay.querySelector('#inpProtocol');
    if (pr) currentContract.protocol = pr.value.trim();
    const chkM = overlay.querySelector('#chkContractMidi');
    if (chkM) currentContract.midi = chkM.checked;
  } else if (activeTab === 'cabling') {
    const inputs = overlay.querySelectorAll('.cabling-step-input');
    const updatedSteps = [];
    inputs.forEach(inp => {
      const val = inp.value.trim();
      if (val) updatedSteps.push(val);
    });
    currentContract.cablingSteps = updatedSteps;
  } else if (activeTab === 'lifecycle') {
    const rows = overlay.querySelectorAll('#lifecycleActionsContainer > div');
    const updatedActions = [];
    rows.forEach((row) => {
      const desc = row.querySelector('.lf-desc')?.value.trim() || '';
      const method = row.querySelector('.lf-method')?.value || 'MIDI_CC';
      const ch = parseInt(row.querySelector('.lf-channel')?.value, 10) || 1;
      const cc = parseInt(row.querySelector('.lf-cc')?.value, 10);
      const val = parseFloat(row.querySelector('.lf-val')?.value);
      const delay = parseInt(row.querySelector('.lf-delay')?.value, 10) || 50;
      const sysex = row.querySelector('.lf-sysex')?.value.trim();

      const act = { description: desc, method, settlingDelayMs: delay };
      if (method === 'MIDI_CC') {
        act.channel = ch;
        act.cc = !isNaN(cc) ? cc : 74;
        act.normalizedValue = !isNaN(val) ? val : 0.5;
      } else if (method === 'NRPN') {
        act.channel = ch;
        act.nrpn = !isNaN(cc) ? cc : 0;
        act.normalizedValue = !isNaN(val) ? val : 0.5;
      } else if (method === 'SYSEX_RAW') {
        act.sysexHexPayload = sysex || '';
      } else if (method === 'MANUAL_PROMPT') {
        act.normalizedValue = !isNaN(val) ? val : 0.5;
      }
      updatedActions.push(act);
    });
    if (!currentContract.lifecycle) currentContract.lifecycle = {};
    currentContract.lifecycle.preSessionSetup = updatedActions;
  } else if (activeTab === 'controls') {
    const rows = overlay.querySelectorAll('#controlsContainer > div');
    const updatedCtrls = [];
    rows.forEach((row) => {
      const name = row.querySelector('.ctrl-name')?.value.trim();
      if (!name) return;
      const type = row.querySelector('.ctrl-type')?.value || 'Knob';
      const defVal = parseFloat(row.querySelector('.ctrl-default')?.value);
      const unit = row.querySelector('.ctrl-unit')?.value.trim() || '%';
      const ctrlObj = { name, type, defaultVal: !isNaN(defVal) ? defVal : 0.5, unit };
      const prov = row.getAttribute('data-provenance');
      if (prov) ctrlObj.provenance = prov;
      const ccAttr = row.getAttribute('data-midi-cc');
      if (ccAttr !== null && ccAttr !== '' && !isNaN(parseInt(ccAttr, 10))) {
        ctrlObj.midiCc = parseInt(ccAttr, 10);
      }
      const nrpnAttr = row.getAttribute('data-nrpn');
      if (nrpnAttr) ctrlObj.nrpn = nrpnAttr;
      updatedCtrls.push(ctrlObj);
    });
    currentContract.controls = updatedCtrls;
  } else if (activeTab === 'json') {
    const txt = overlay.querySelector('#txtRawJson');
    if (txt) {
      try {
        ctx.currentContract = JSON.parse(txt.value);
      } catch (_) {}
    }
  }
}

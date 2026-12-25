/**
 * Puente MCP en memoria a través de WebView2 y registro de herramientas en CopilotOrchestrator.
 */

const SIDE_EFFECT_TOOLS = new Set([
  'audiolab_capture_hardware',
  'audiolab_generate_stimulus',
  'audiolab_render_vst3',
  'audiolab_extract_wet_stage'
]);

export function callMcpBridge(adapter, method, params = {}, timeoutMs = 15000) {
  const hasNative = typeof window !== 'undefined'
    && window.__JUCE__ && window.__JUCE__.backend
    && typeof window.__JUCE__.backend.emitEvent === 'function';
  if (!hasNative) {
    return Promise.reject(new Error('MCP in-memory bridge requires ABDAudioLab Desktop (JUCE WebView2).'));
  }

  if (!adapter._mcpPending) {
    adapter._mcpSeq = 1;
    adapter._mcpPending = new Map();
    window.__JUCE__.backend.addEventListener('mcpJsonRpcResponse', (resp) => {
      if (!resp || resp.id == null) return;
      const entry = adapter._mcpPending.get(resp.id);
      if (!entry) return;
      adapter._mcpPending.delete(resp.id);
      clearTimeout(entry.timer);
      if (resp.error) {
        entry.reject(new Error(resp.error.message || 'MCP JSON-RPC error'));
      } else {
        entry.resolve(resp.result);
      }
    });
  }

  const id = adapter._mcpSeq++;
  return new Promise((resolve, reject) => {
    const timer = setTimeout(() => {
      adapter._mcpPending.delete(id);
      reject(new Error(`MCP request timeout (${method})`));
    }, timeoutMs);
    adapter._mcpPending.set(id, { resolve, reject, timer });
    window.__JUCE__.backend.emitEvent('nativeEvent', {
      action: 'mcpJsonRpc',
      id,
      method,
      params
    });
  });
}

export async function registerMcpToolsOnOrchestrator(adapter, orchestrator) {
  if (!orchestrator || typeof orchestrator.registerTool !== 'function') {
    return [];
  }
  let toolsList = [];
  try {
    const res = await adapter.listMcpTools();
    toolsList = Array.isArray(res?.tools) ? res.tools : [];
  } catch {
    return [];
  }

  const registered = [];
  for (const mcpTool of toolsList) {
    if (!mcpTool || !mcpTool.name) continue;
    const schemaProps = mcpTool.inputSchema?.properties || {};
    const requiredList = Array.isArray(mcpTool.inputSchema?.required) ? mcpTool.inputSchema.required : [];
    const jsonParamKeys = new Set();
    const params = {};

    for (const [key, def] of Object.entries(schemaProps)) {
      const rawType = def?.type || 'string';
      let mappedType = 'string';
      let desc = def?.description || key;
      if (rawType === 'number' || rawType === 'integer') {
        mappedType = 'number';
      } else if (rawType === 'boolean') {
        mappedType = 'boolean';
      } else if (rawType === 'array' || rawType === 'object') {
        mappedType = 'string';
        jsonParamKeys.add(key);
        desc = `${desc} (JSON ${rawType})`;
      }

      params[key] = {
        type: mappedType,
        required: requiredList.includes(key),
        description: desc,
        ...(Array.isArray(def?.enum) ? { enumValues: def.enum } : {})
      };
    }

    orchestrator.registerTool({
      name: mcpTool.name,
      description: mcpTool.description || mcpTool.name,
      scopes: ['global'],
      readOnlyNavigation: false,
      destructive: SIDE_EFFECT_TOOLS.has(mcpTool.name),
      params,
      execute: async (rawArgs = {}) => {
        const parsedArgs = { ...rawArgs };
        for (const key of jsonParamKeys) {
          if (typeof parsedArgs[key] === 'string') {
            try {
              parsedArgs[key] = JSON.parse(parsedArgs[key]);
            } catch (err) {
              return { ok: false, summary: `JSON inválido en parámetro '${key}': ${err.message}` };
            }
          }
        }
        if (mcpTool.name === 'audiolab_capture_hardware' && parsedArgs.confirmHardwareCapture !== true) {
          return {
            ok: false,
            summary: 'Seguridad: audiolab_capture_hardware requiere confirmHardwareCapture=true explícito.'
          };
        }
        try {
          const mcpRes = await adapter.callMcpTool(mcpTool.name, parsedArgs);
          const textSummary = Array.isArray(mcpRes?.content)
            ? mcpRes.content.map((c) => c?.text || '').filter(Boolean).join('\n')
            : JSON.stringify(mcpRes);
          return { ok: !mcpRes?.isError, summary: textSummary || 'OK' };
        } catch (err) {
          return { ok: false, summary: err?.message || 'Error ejecutando herramienta MCP' };
        }
      }
    });
    registered.push(mcpTool.name);
  }

  return registered;
}

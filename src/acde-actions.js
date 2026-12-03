/**
 * Dopame OS Agent Action handlers registered via `acde:actions`.
 * Distributed as a local static ESM module at `/_studio/acde-actions.js`
 * and loaded inside Dopame OS (`acde.local`) on both Mealie pages and `/_studio`.
 */
import { actions } from 'acde:actions';

function getMealieToken() {
  try {
    const m = document.cookie.match(/(?:^|;\s*)mealie\.access_token=([^;]+)/);
    if (m && m[1]) return decodeURIComponent(m[1]);
    return window.localStorage.getItem('mealie.access_token') || '';
  } catch {
    return '';
  }
}

async function callActionBridge(actionName, args, call) {
  if (call?.signal?.aborted) {
    return { error: { code: 'cancelled', message: 'Action was cancelled before execution.' } };
  }

  const headers = { 'Content-Type': 'application/json' };
  const token = getMealieToken();
  if (token) {
    headers.Authorization = `Bearer ${token}`;
  }

  try {
    const res = await fetch(`/api/actions/${encodeURIComponent(actionName)}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(args && typeof args === 'object' ? args : {}),
      signal: call?.signal,
    });
    const data = await res.json().catch(() => null);
    if (data && (data.ok === true || data.error)) {
      return data;
    }
    return {
      error: {
        code: `HTTP_${res.status}`,
        message: `Unexpected backend response (HTTP ${res.status})`,
      },
    };
  } catch (err) {
    if (err && err.name === 'AbortError') {
      return { error: { code: 'cancelled', message: 'Action aborted by caller signal.' } };
    }
    return {
      error: {
        code: 'BRIDGE_ERROR',
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

if (actions && typeof actions.handle === 'function' && !window.__MEALIE_ACDE_ACTIONS_REGISTERED__) {
  window.__MEALIE_ACDE_ACTIONS_REGISTERED__ = true;

  actions.handle('get_app_health', async (args, call) => {
    call?.progress?.(0.2, 'Checking Mealie FastAPI & SQLite health');
    return await callActionBridge('get_app_health', args || {}, call);
  });

  actions.handle('create_recipe', async (args, call) => {
    if (!args || typeof args !== 'object') {
      return { error: { code: 'INVALID_ARGUMENT', message: 'Expected object arguments.' } };
    }
    call?.progress?.(0.25, 'Creating recipe in Mealie');
    return await callActionBridge('create_recipe', args, call);
  });

  actions.handle('schedule_meal_plan', async (args, call) => {
    if (!args || typeof args !== 'object') {
      return { error: { code: 'INVALID_ARGUMENT', message: 'Expected object arguments.' } };
    }
    call?.progress?.(0.25, 'Scheduling recipe into Mealie meal plan');
    return await callActionBridge('schedule_meal_plan', args, call);
  });

  actions.handle('generate_shopping_list', async (args, call) => {
    if (args !== undefined && args !== null && typeof args !== 'object') {
      return { error: { code: 'INVALID_ARGUMENT', message: 'Expected object arguments.' } };
    }
    call?.progress?.(0.25, 'Generating shopping list from meal plan or recipes');
    return await callActionBridge('generate_shopping_list', args || {}, call);
  });

  actions.handle('toggle_shopping_item', async (args, call) => {
    if (!args || typeof args !== 'object') {
      return { error: { code: 'INVALID_ARGUMENT', message: 'Expected object arguments.' } };
    }
    call?.progress?.(0.25, 'Updating shopping list item state');
    return await callActionBridge('toggle_shopping_item', args, call);
  });
}

import crypto from 'node:crypto';
import fs from 'node:fs';
import http from 'node:http';
import path from 'node:path';
import type { MealieSupervisor } from './mealie.ts';
import { PRESET_RECIPES, type PresetRecipe } from './presets.ts';
import { generateRecipePng, type DishPalette } from './recipe-art.ts';

export type ActionBridgeResult =
  | { ok: true; output: unknown }
  | { error: { code: string; message: string } };

interface MealieApiResponse {
  status: number;
  json: unknown;
  text: string;
}

const VALID_MEAL_TYPES = new Set(['breakfast', 'lunch', 'dinner', 'side']);

function invalidArg(message: string): ActionBridgeResult {
  return { error: { code: 'INVALID_ARGUMENT', message } };
}

function formatLocalDate(d: Date): string {
  const y = d.getFullYear();
  const m = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  return `${y}-${m}-${day}`;
}

function getCurrentWeekDates(): string[] {
  const now = new Date();
  const dow = now.getDay(); // 0=Sun..6=Sat
  const mondayOffset = dow === 0 ? -6 : 1 - dow;
  const monday = new Date(now.getFullYear(), now.getMonth(), now.getDate() + mondayOffset);
  const dates: string[] = [];
  for (let i = 0; i < 7; i++) {
    const cur = new Date(monday.getFullYear(), monday.getMonth(), monday.getDate() + i);
    dates.push(formatLocalDate(cur));
  }
  return dates;
}

export function inspectRecipeStorage(dataDir: string): {
  recipeDirsCount: number;
  imageFilesCount: number;
  totalBytes: number;
} {
  const recipesRoot = path.join(dataDir, 'recipes');
  if (!fs.existsSync(recipesRoot)) {
    return { recipeDirsCount: 0, imageFilesCount: 0, totalBytes: 0 };
  }
  let recipeDirsCount = 0;
  let imageFilesCount = 0;
  let totalBytes = 0;

  const walk = (dir: string) => {
    for (const entry of fs.readdirSync(dir)) {
      const full = path.join(dir, entry);
      let st: fs.Stats;
      try {
        st = fs.lstatSync(full);
      } catch {
        continue;
      }
      if (st.isDirectory()) {
        walk(full);
      } else if (st.isFile()) {
        totalBytes += st.size;
        if (/\.(webp|png|jpe?g|gif)$/i.test(entry)) {
          imageFilesCount++;
        }
      }
    }
  };

  for (const entry of fs.readdirSync(recipesRoot)) {
    const full = path.join(recipesRoot, entry);
    try {
      if (fs.lstatSync(full).isDirectory()) {
        recipeDirsCount++;
        walk(full);
      }
    } catch {
      // ignore
    }
  }
  return { recipeDirsCount, imageFilesCount, totalBytes };
}

export type SmartCategory = 'produce' | 'protein' | 'pantry' | 'other';

export function classifyIngredient(text: string): SmartCategory {
  const s = text.toLowerCase();
  if (
    /西红柿|番茄|西兰花|黄瓜|洋葱|大蒜|蒜|葱|姜|彩椒|青椒|红椒|口蘑|蘑菇|青菜|白菜|萝卜|土豆|生菜|菠菜|蔬|果|柠檬|苹果|香菜|芹菜|tomato|broccoli|cucumber|onion|garlic|scallion|pepper|mushroom|lettuce|spinach|carrot|potato|vegetable|herb|ginger/i.test(
      s
    )
  ) {
    return 'produce';
  }
  if (
    /鸡蛋|蛋|鸡腿|鸡胸|鸡肉|牛肉|牛柳|牛里脊|猪肉|五花肉|排骨|鱼|三文鱼|金枪鱼|鳕鱼|鲈鱼|虾|肉|牛奶|奶油|奶酪|芝士|黄油|豆腐|egg|chicken|beef|pork|fish|salmon|tuna|cod|bass|shrimp|milk|cream|butter|cheese|tofu|meat/i.test(
      s
    )
  ) {
    return 'protein';
  }
  if (
    /盐|糖|生抽|老抽|酱油|醋|蚝油|料酒|胡椒|辣椒|芝麻|花生|大米|米|面|意面|意大利面|淀粉|油|蜂蜜|调味|酱|salt|sugar|soy sauce|vinegar|oyster|wine|pepper|chili|sesame|peanut|rice|pasta|spaghetti|noodle|flour|oil|honey|sauce|starch/i.test(
      s
    )
  ) {
    return 'pantry';
  }
  return 'other';
}

export class MealieApiClient {
  private cachedAdminToken: string | null = null;
  private readonly supervisor: MealieSupervisor;

  constructor(supervisor: MealieSupervisor) {
    this.supervisor = supervisor;
  }

  invalidateToken(): void {
    this.cachedAdminToken = null;
  }

  request(
    method: string,
    apiPath: string,
    options: {
      headers?: Record<string, string>;
      body?: Buffer | string;
      timeoutMs?: number;
    } = {}
  ): Promise<MealieApiResponse> {
    const endpoint = this.supervisor.getEndpoint();
    if (!endpoint || !this.supervisor.isReady()) {
      return Promise.reject(new Error('Mealie backend is not ready yet.'));
    }

    const bodyBuf =
      options.body === undefined
        ? undefined
        : Buffer.isBuffer(options.body)
          ? options.body
          : Buffer.from(options.body, 'utf8');

    const headers: Record<string, string> = {
      ...(options.headers || {}),
    };
    if (bodyBuf !== undefined && !headers['Content-Length']) {
      headers['Content-Length'] = String(bodyBuf.length);
    }

    const reqOpts: http.RequestOptions =
      endpoint.mode === 'af_unix'
        ? {
            socketPath: endpoint.socketPath,
            method,
            path: apiPath,
            headers,
            timeout: options.timeoutMs ?? 20_000,
          }
        : {
            hostname: endpoint.host || '127.0.0.1',
            port: endpoint.port,
            method,
            path: apiPath,
            headers,
            timeout: options.timeoutMs ?? 20_000,
          };

    return new Promise((resolve, reject) => {
      const req = http.request(reqOpts, (res) => {
        const chunks: Buffer[] = [];
        res.on('data', (c: Buffer) => chunks.push(c));
        res.on('end', () => {
          const text = Buffer.concat(chunks).toString('utf8');
          let json: unknown = null;
          try {
            json = text ? JSON.parse(text) : null;
          } catch {
            json = null;
          }
          resolve({ status: res.statusCode || 500, json, text });
        });
      });
      req.on('timeout', () => {
        req.destroy(new Error(`Mealie API request timed out: ${method} ${apiPath}`));
      });
      req.on('error', reject);
      if (bodyBuf) req.write(bodyBuf);
      req.end();
    });
  }

  async resolveToken(callerAuthHeader?: string): Promise<string> {
    if (callerAuthHeader) {
      const m = callerAuthHeader.match(/^Bearer\s+(.+)$/i);
      if (m?.[1]) {
        const check = await this.request('GET', '/api/users/self', {
          headers: { Authorization: `Bearer ${m[1]}` },
        });
        if (check.status === 200) return m[1];
      }
    }

    if (this.cachedAdminToken) {
      const check = await this.request('GET', '/api/users/self', {
        headers: { Authorization: `Bearer ${this.cachedAdminToken}` },
      });
      if (check.status === 200) return this.cachedAdminToken;
      this.cachedAdminToken = null;
    }

    const creds = new URLSearchParams();
    creds.set('username', 'changeme@example.com');
    creds.set('password', 'MyPassword');
    const loginRes = await this.request('POST', '/api/auth/token', {
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: creds.toString(),
    });
    if (loginRes.status === 200 && loginRes.json && typeof loginRes.json === 'object') {
      const tok = (loginRes.json as Record<string, unknown>).access_token;
      if (typeof tok === 'string' && tok) {
        this.cachedAdminToken = tok;
        return tok;
      }
    }
    throw new Error(
      `Unable to authenticate with Mealie (HTTP ${loginRes.status}). Sign in to Mealie or keep default admin credentials.`
    );
  }

  async authedJson(
    token: string,
    method: string,
    apiPath: string,
    payload?: unknown
  ): Promise<MealieApiResponse> {
    const headers: Record<string, string> = {
      Authorization: `Bearer ${token}`,
      Accept: 'application/json',
    };
    let body: string | undefined;
    if (payload !== undefined) {
      headers['Content-Type'] = 'application/json';
      body = JSON.stringify(payload);
    }
    return await this.request(method, apiPath, { headers, body });
  }

  async uploadRecipePng(token: string, slug: string, pngBuf: Buffer, filename = 'dish.png'): Promise<MealieApiResponse> {
    const boundary = `----MealieStudio${crypto.randomBytes(8).toString('hex')}`;
    const parts: Buffer[] = [
      Buffer.from(
        `--${boundary}\r\nContent-Disposition: form-data; name="image"; filename="${filename}"\r\nContent-Type: image/png\r\n\r\n`,
        'utf8'
      ),
      pngBuf,
      Buffer.from(
        `\r\n--${boundary}\r\nContent-Disposition: form-data; name="extension"\r\n\r\npng\r\n--${boundary}--\r\n`,
        'utf8'
      ),
    ];
    const multipartBody = Buffer.concat(parts);
    return await this.request('PUT', `/api/recipes/${encodeURIComponent(slug)}/image`, {
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': `multipart/form-data; boundary=${boundary}`,
      },
      body: multipartBody,
    });
  }
}

export async function createRecipeInMealie(
  client: MealieApiClient,
  token: string,
  params: {
    name: string;
    description?: string;
    ingredients: string[];
    instructions: string[];
    generateImage?: boolean;
    palette?: DishPalette;
  }
): Promise<{
  id: string;
  slug: string;
  name: string;
  hasImage: boolean;
  ingredientsCount: number;
  instructionsCount: number;
}> {
  const createRes = await client.authedJson(token, 'POST', '/api/recipes', { name: params.name });
  if (createRes.status !== 201 || typeof createRes.json !== 'string') {
    throw new Error(`Failed to create recipe "${params.name}" (HTTP ${createRes.status}): ${createRes.text.slice(0, 200)}`);
  }
  const slug = createRes.json;

  const getRes = await client.authedJson(token, 'GET', `/api/recipes/${encodeURIComponent(slug)}`);
  if (getRes.status !== 200 || !getRes.json || typeof getRes.json !== 'object') {
    throw new Error(`Failed to fetch created recipe "${slug}" (HTTP ${getRes.status})`);
  }
  const full = getRes.json as Record<string, unknown>;

  const recipeIngredient = params.ingredients.map((line) => ({
    quantity: null,
    unit: null,
    food: null,
    note: line.trim(),
    display: line.trim(),
    title: '',
    originalText: line.trim(),
    referenceId: crypto.randomUUID(),
  }));

  const recipeInstructions = params.instructions.map((step) => ({
    id: crypto.randomUUID(),
    title: '',
    summary: '',
    text: step.trim(),
    ingredientReferences: [],
  }));

  const updatedPayload = {
    ...full,
    name: params.name,
    description: params.description ?? '',
    recipeIngredient,
    recipeInstructions,
  };

  const putRes = await client.authedJson(token, 'PUT', `/api/recipes/${encodeURIComponent(slug)}`, updatedPayload);
  if (putRes.status !== 200) {
    throw new Error(`Failed to save recipe "${slug}" details (HTTP ${putRes.status}): ${putRes.text.slice(0, 200)}`);
  }

  let hasImage = false;
  if (params.generateImage !== false) {
    const pngBuf = generateRecipePng(params.name, params.palette);
    const imgRes = await client.uploadRecipePng(token, slug, pngBuf, `${slug}.png`);
    hasImage = imgRes.status === 200;
  }

  return {
    id: String(full.id || ''),
    slug,
    name: params.name,
    hasImage,
    ingredientsCount: recipeIngredient.length,
    instructionsCount: recipeInstructions.length,
  };
}

export async function handleActionBridge(
  supervisor: MealieSupervisor,
  client: MealieApiClient,
  actionName: string,
  rawArgs: unknown,
  callerAuthHeader?: string
): Promise<ActionBridgeResult> {
  const args = rawArgs && typeof rawArgs === 'object' && !Array.isArray(rawArgs)
    ? (rawArgs as Record<string, unknown>)
    : null;

  if (!supervisor.isReady()) {
    return { error: { code: 'SERVICE_UNAVAILABLE', message: 'Mealie FastAPI backend is still starting.' } };
  }

  try {
    // 1. get_app_health
    if (actionName === 'get_app_health') {
      const health = supervisor.getHealth();
      const storage = inspectRecipeStorage(health.dataDir);
      let recipesCount = 0;
      let mealPlansCount = 0;
      let shoppingListsCount = 0;

      try {
        const token = await client.resolveToken(callerAuthHeader);
        const [rRecipes, rPlans, rLists] = await Promise.all([
          client.authedJson(token, 'GET', '/api/recipes?perPage=1'),
          client.authedJson(
            token,
            'GET',
            `/api/households/mealplans?start_date=${getCurrentWeekDates()[0]}&end_date=${getCurrentWeekDates()[6]}&include_week_entries=true&perPage=50`
          ),
          client.authedJson(token, 'GET', '/api/households/shopping/lists?perPage=50'),
        ]);
        recipesCount = Number((rRecipes.json as Record<string, unknown>)?.total ?? 0);
        mealPlansCount = Number((rPlans.json as Record<string, unknown>)?.total ?? 0);
        shoppingListsCount = Number((rLists.json as Record<string, unknown>)?.total ?? 0);
      } catch {
        // non-fatal stats lookup
      }

      return {
        ok: true,
        output: {
          ready: health.ready,
          mode: health.mode,
          socketPath: health.socketPath,
          port: health.port,
          pid: health.pid,
          startupMs: health.startupMs,
          dataDir: health.dataDir,
          sqlite: health.sqlite,
          storage,
          stats: { recipesCount, mealPlansCount, shoppingListsCount },
        },
      };
    }

    if (!args) {
      return invalidArg('Expected a JSON object for action arguments.');
    }

    const token = await client.resolveToken(callerAuthHeader);

    // 2. create_recipe
    if (actionName === 'create_recipe') {
      const name = typeof args.name === 'string' ? args.name.trim() : '';
      if (!name || name.length > 160) {
        return invalidArg('Field "name" must be a non-empty string (1..160 chars).');
      }
      if (args.description !== undefined && typeof args.description !== 'string') {
        return invalidArg('Field "description" must be a string when provided.');
      }
      if (!Array.isArray(args.ingredients) || args.ingredients.length === 0) {
        return invalidArg('Field "ingredients" must be a non-empty string array.');
      }
      const ingredients = args.ingredients
        .map((x) => (typeof x === 'string' ? x.trim() : ''))
        .filter(Boolean);
      if (ingredients.length !== args.ingredients.length) {
        return invalidArg('Every element of "ingredients" must be a non-empty string.');
      }

      if (!Array.isArray(args.instructions) || args.instructions.length === 0) {
        return invalidArg('Field "instructions" must be a non-empty string array.');
      }
      const instructions = args.instructions
        .map((x) => (typeof x === 'string' ? x.trim() : ''))
        .filter(Boolean);
      if (instructions.length !== args.instructions.length) {
        return invalidArg('Every element of "instructions" must be a non-empty string.');
      }

      const generateImage = args.generateImage === undefined ? true : Boolean(args.generateImage);
      const created = await createRecipeInMealie(client, token, {
        name,
        description: (args.description as string | undefined) ?? '',
        ingredients,
        instructions,
        generateImage,
      });

      return { ok: true, output: created };
    }

    // 3. schedule_meal_plan
    if (actionName === 'schedule_meal_plan') {
      const recipeIdRaw = typeof args.recipeId === 'string' ? args.recipeId.trim() : '';
      const recipeSlugRaw = typeof args.recipeSlug === 'string' ? args.recipeSlug.trim() : '';
      if (!recipeIdRaw && !recipeSlugRaw) {
        return invalidArg('Provide either "recipeId" or "recipeSlug".');
      }

      const dateStr =
        typeof args.date === 'string' && args.date.trim()
          ? args.date.trim()
          : formatLocalDate(new Date());
      if (!/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
        return invalidArg('Field "date" must match YYYY-MM-DD format.');
      }

      const entryType =
        typeof args.entryType === 'string' && args.entryType.trim()
          ? args.entryType.trim().toLowerCase()
          : 'dinner';
      if (!VALID_MEAL_TYPES.has(entryType)) {
        return invalidArg('Field "entryType" must be one of: breakfast, lunch, dinner, side.');
      }

      let recipeId = recipeIdRaw;
      let recipeName = '';
      if (!recipeId && recipeSlugRaw) {
        const recRes = await client.authedJson(token, 'GET', `/api/recipes/${encodeURIComponent(recipeSlugRaw)}`);
        if (recRes.status !== 200 || !recRes.json || typeof recRes.json !== 'object') {
          return { error: { code: 'NOT_FOUND', message: `Recipe slug "${recipeSlugRaw}" not found.` } };
        }
        recipeId = String((recRes.json as Record<string, unknown>).id || '');
        recipeName = String((recRes.json as Record<string, unknown>).name || '');
      }

      const planRes = await client.authedJson(token, 'POST', '/api/households/mealplans', {
        date: dateStr,
        entryType,
        title: '',
        text: '',
        recipeId,
      });
      if (planRes.status !== 201 || !planRes.json || typeof planRes.json !== 'object') {
        return {
          error: {
            code: `HTTP_${planRes.status}`,
            message: `Meal plan creation failed (HTTP ${planRes.status}): ${planRes.text.slice(0, 200)}`,
          },
        };
      }
      const entry = planRes.json as Record<string, unknown>;
      const recipeObj = entry.recipe as Record<string, unknown> | null | undefined;
      return {
        ok: true,
        output: {
          id: entry.id,
          date: entry.date,
          entryType: entry.entryType,
          recipeId: entry.recipeId,
          recipeName: recipeObj?.name ? String(recipeObj.name) : recipeName,
        },
      };
    }

    // 4. generate_shopping_list
    if (actionName === 'generate_shopping_list') {
      const listName =
        typeof args.listName === 'string' && args.listName.trim()
          ? args.listName.trim()
          : 'Weekly Groceries';

      let recipeIds: string[] = [];
      if (args.recipeIds !== undefined) {
        if (!Array.isArray(args.recipeIds) || args.recipeIds.some((x) => typeof x !== 'string' || !x.trim())) {
          return invalidArg('Field "recipeIds" must be an array of non-empty recipe UUID strings.');
        }
        recipeIds = args.recipeIds.map((x) => (x as string).trim());
      } else {
        const week = getCurrentWeekDates();
        const planRes = await client.authedJson(
          token,
          'GET',
          `/api/households/mealplans?start_date=${week[0]}&end_date=${week[6]}&include_week_entries=true&perPage=100`
        );
        const items = Array.isArray((planRes.json as Record<string, unknown>)?.items)
          ? ((planRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
          : [];
        const seen = new Set<string>();
        for (const it of items) {
          if (typeof it.recipeId === 'string' && it.recipeId && !seen.has(it.recipeId)) {
            seen.add(it.recipeId);
            recipeIds.push(it.recipeId);
          }
        }
      }

      if (recipeIds.length === 0) {
        return invalidArg('No recipes scheduled this week and no "recipeIds" provided.');
      }

      // Reuse existing shopping list by name or create a new one
      const listsRes = await client.authedJson(token, 'GET', '/api/households/shopping/lists?perPage=50');
      const existingLists = Array.isArray((listsRes.json as Record<string, unknown>)?.items)
        ? ((listsRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
        : [];
      let targetList = existingLists.find((l) => String(l.name || '') === listName);

      if (!targetList) {
        const createListRes = await client.authedJson(token, 'POST', '/api/households/shopping/lists', {
          name: listName,
        });
        if (createListRes.status !== 201 || !createListRes.json || typeof createListRes.json !== 'object') {
          return {
            error: {
              code: `HTTP_${createListRes.status}`,
              message: `Failed to create shopping list "${listName}"`,
            },
          };
        }
        targetList = createListRes.json as Record<string, unknown>;
      }

      const listId = String(targetList.id || '');
      const bulkPayload = recipeIds.map((recipeId) => ({
        recipeId,
        recipeIncrementQuantity: 1,
      }));

      const addRes = await client.authedJson(
        token,
        'POST',
        `/api/households/shopping/lists/${encodeURIComponent(listId)}/recipe`,
        bulkPayload
      );
      if (addRes.status !== 200 || !addRes.json || typeof addRes.json !== 'object') {
        return {
          error: {
            code: `HTTP_${addRes.status}`,
            message: `Failed to import recipes into shopping list (HTTP ${addRes.status}): ${addRes.text.slice(0, 200)}`,
          },
        };
      }

      const updatedList = addRes.json as Record<string, unknown>;
      const listItems = Array.isArray(updatedList.listItems)
        ? (updatedList.listItems as Array<Record<string, unknown>>)
        : [];

      return {
        ok: true,
        output: {
          listId,
          listName: String(updatedList.name || listName),
          recipesImported: recipeIds.length,
          itemsCount: listItems.length,
          items: listItems.map((it) => ({
            id: String(it.id || ''),
            display: String(it.display || it.note || ''),
            note: String(it.note || ''),
            checked: Boolean(it.checked),
            category: classifyIngredient(String(it.display || it.note || '')),
          })),
        },
      };
    }

    // 5. toggle_shopping_item
    if (actionName === 'toggle_shopping_item') {
      if (typeof args.checked !== 'boolean') {
        return invalidArg('Field "checked" must be a boolean.');
      }
      const itemIdArg = typeof args.itemId === 'string' ? args.itemId.trim() : '';
      const listIdArg = typeof args.listId === 'string' ? args.listId.trim() : '';
      const itemNoteArg = typeof args.itemNote === 'string' ? args.itemNote.trim() : '';

      if (!itemIdArg && (!listIdArg || !itemNoteArg)) {
        return invalidArg('Provide either "itemId" or both "listId" and "itemNote".');
      }

      let targetItem: Record<string, unknown> | null = null;
      let targetListId = listIdArg;

      if (itemIdArg) {
        const itemRes = await client.authedJson(
          token,
          'GET',
          `/api/households/shopping/items/${encodeURIComponent(itemIdArg)}`
        );
        if (itemRes.status !== 200 || !itemRes.json || typeof itemRes.json !== 'object') {
          return { error: { code: 'NOT_FOUND', message: `Shopping item "${itemIdArg}" not found.` } };
        }
        targetItem = itemRes.json as Record<string, unknown>;
        targetListId = String(targetItem.shoppingListId || targetListId);
      } else {
        const listRes = await client.authedJson(
          token,
          'GET',
          `/api/households/shopping/lists/${encodeURIComponent(listIdArg)}`
        );
        if (listRes.status !== 200 || !listRes.json || typeof listRes.json !== 'object') {
          return { error: { code: 'NOT_FOUND', message: `Shopping list "${listIdArg}" not found.` } };
        }
        const items = Array.isArray((listRes.json as Record<string, unknown>).listItems)
          ? ((listRes.json as Record<string, unknown>).listItems as Array<Record<string, unknown>>)
          : [];
        const needle = itemNoteArg.toLowerCase();
        targetItem =
          items.find((it) => String(it.display || it.note || '').toLowerCase().includes(needle)) || null;
        if (!targetItem) {
          return {
            error: {
              code: 'NOT_FOUND',
              message: `No shopping item matching "${itemNoteArg}" found in list "${listIdArg}".`,
            },
          };
        }
      }

      const itemId = String(targetItem.id || '');
      const putRes = await client.authedJson(
        token,
        'PUT',
        `/api/households/shopping/items/${encodeURIComponent(itemId)}`,
        {
          ...targetItem,
          checked: args.checked,
        }
      );
      if (putRes.status !== 200) {
        return {
          error: {
            code: `HTTP_${putRes.status}`,
            message: `Failed to update shopping item (HTTP ${putRes.status}): ${putRes.text.slice(0, 200)}`,
          },
        };
      }

      // Fetch updated progress for the list
      let checkedCount = 0;
      let totalCount = 0;
      if (targetListId) {
        const listAfter = await client.authedJson(
          token,
          'GET',
          `/api/households/shopping/lists/${encodeURIComponent(targetListId)}`
        );
        const listItems = Array.isArray((listAfter.json as Record<string, unknown>)?.listItems)
          ? ((listAfter.json as Record<string, unknown>).listItems as Array<Record<string, unknown>>)
          : [];
        totalCount = listItems.length;
        checkedCount = listItems.filter((it) => Boolean(it.checked)).length;
      }

      return {
        ok: true,
        output: {
          itemId,
          listId: targetListId,
          display: String(targetItem.display || targetItem.note || ''),
          checked: args.checked,
          progress: {
            checked: checkedCount,
            total: totalCount,
            percent: totalCount > 0 ? Math.round((checkedCount / totalCount) * 100) : 0,
          },
        },
      };
    }

    return { error: { code: 'UNKNOWN_ACTION', message: `Unknown action "${actionName}".` } };
  } catch (err) {
    return {
      error: {
        code: 'ACTION_EXECUTION_ERROR',
        message: err instanceof Error ? err.message : String(err),
      },
    };
  }
}

// =====================================================================
// STUDIO FEATURE BACKEND HANDLERS (/api/studio/*)
// =====================================================================

export async function handleStudioApi(
  supervisor: MealieSupervisor,
  client: MealieApiClient,
  method: string,
  pathname: string,
  query: URLSearchParams,
  body: Record<string, unknown>,
  callerAuthHeader?: string
): Promise<{ status: number; payload: unknown }> {
  if (!supervisor.isReady()) {
    return { status: 503, payload: { ok: false, error: 'Mealie backend is starting...' } };
  }

  const token = await client.resolveToken(callerAuthHeader);

  // 1. GET /api/studio/presets
  if (pathname === '/api/studio/presets' && method === 'GET') {
    const recRes = await client.authedJson(token, 'GET', '/api/recipes?perPage=200');
    const items = Array.isArray((recRes.json as Record<string, unknown>)?.items)
      ? ((recRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];
    const byName = new Map<string, Record<string, unknown>>();
    for (const r of items) {
      byName.set(String(r.name || '').toLowerCase(), r);
    }

    const week = getCurrentWeekDates();
    const planRes = await client.authedJson(
      token,
      'GET',
      `/api/households/mealplans?start_date=${week[0]}&end_date=${week[6]}&include_week_entries=true&perPage=100`
    );
    const weekPlans = Array.isArray((planRes.json as Record<string, unknown>)?.items)
      ? ((planRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];

    const presets = PRESET_RECIPES.map((p) => {
      const existing = byName.get(p.nameZh.toLowerCase()) || byName.get(p.nameEn.toLowerCase()) || null;
      return {
        ...p,
        imported: Boolean(existing),
        existingId: existing ? String(existing.id || '') : null,
        existingSlug: existing ? String(existing.slug || '') : null,
      };
    });

    return {
      status: 200,
      payload: {
        ok: true,
        presets,
        weekRange: { start: week[0], end: week[6], dates: week },
        weekPlansCount: weekPlans.length,
        weekPlans: weekPlans.map((w) => ({
          id: w.id,
          date: w.date,
          entryType: w.entryType,
          recipeId: w.recipeId,
          recipeName: (w.recipe as Record<string, unknown> | null)?.name || w.title || '',
          recipeSlug: (w.recipe as Record<string, unknown> | null)?.slug || '',
        })),
      },
    };
  }

  // 2. POST /api/studio/presets/import
  if (pathname === '/api/studio/presets/import' && method === 'POST') {
    const lang = body.lang === 'en' ? 'en' : 'zh';
    const presetIds = Array.isArray(body.presetIds)
      ? (body.presetIds as unknown[]).filter((x): x is string => typeof x === 'string')
      : PRESET_RECIPES.map((p) => p.id);

    const recRes = await client.authedJson(token, 'GET', '/api/recipes?perPage=200');
    const items = Array.isArray((recRes.json as Record<string, unknown>)?.items)
      ? ((recRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];
    const byName = new Map<string, Record<string, unknown>>();
    for (const r of items) {
      byName.set(String(r.name || '').toLowerCase(), r);
    }

    const created: Array<Record<string, unknown>> = [];
    const skipped: Array<Record<string, unknown>> = [];

    for (const pid of presetIds) {
      const preset = PRESET_RECIPES.find((p) => p.id === pid);
      if (!preset) continue;
      const existing = byName.get(preset.nameZh.toLowerCase()) || byName.get(preset.nameEn.toLowerCase());
      if (existing) {
        skipped.push({ id: existing.id, slug: existing.slug, name: existing.name, presetId: preset.id });
        continue;
      }
      const res = await createRecipeInMealie(client, token, {
        name: lang === 'en' ? preset.nameEn : preset.nameZh,
        description: lang === 'en' ? preset.descriptionEn : preset.descriptionZh,
        ingredients: lang === 'en' ? preset.ingredientsEn : preset.ingredientsZh,
        instructions: lang === 'en' ? preset.instructionsEn : preset.instructionsZh,
        generateImage: true,
        palette: preset.palette,
      });
      created.push({ ...res, presetId: preset.id });
    }

    return {
      status: 200,
      payload: { ok: true, createdCount: created.length, skippedCount: skipped.length, created, skipped },
    };
  }

  // 3. POST /api/studio/presets/auto-plan
  if (pathname === '/api/studio/presets/auto-plan' && method === 'POST') {
    const lang = body.lang === 'en' ? 'en' : 'zh';
    const week = getCurrentWeekDates();

    // Ensure all 6 preset recipes exist
    const importRes = await handleStudioApi(
      supervisor,
      client,
      'POST',
      '/api/studio/presets/import',
      new URLSearchParams(),
      { lang, presetIds: PRESET_RECIPES.map((p) => p.id) },
      callerAuthHeader
    );
    const recRes = await client.authedJson(token, 'GET', '/api/recipes?perPage=200');
    const allRecipes = Array.isArray((recRes.json as Record<string, unknown>)?.items)
      ? ((recRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];

    const resolvePresetRecipe = (p: PresetRecipe): Record<string, unknown> | undefined =>
      allRecipes.find((r) => {
        const n = String(r.name || '').toLowerCase();
        return n === p.nameZh.toLowerCase() || n === p.nameEn.toLowerCase();
      });

    const existingPlanRes = await client.authedJson(
      token,
      'GET',
      `/api/households/mealplans?start_date=${week[0]}&end_date=${week[6]}&include_week_entries=true&perPage=100`
    );
    const existingPlans = Array.isArray((existingPlanRes.json as Record<string, unknown>)?.items)
      ? ((existingPlanRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];
    const occupiedKeys = new Set(existingPlans.map((e) => `${e.date}|${e.entryType}`));

    const lunchPresets = PRESET_RECIPES.filter((p) => p.mealSlot === 'lunch');
    const dinnerPresets = PRESET_RECIPES.filter((p) => p.mealSlot === 'dinner');

    const added: Array<Record<string, unknown>> = [];
    let skippedSlots = 0;

    for (let i = 0; i < week.length; i++) {
      const date = week[i]!;
      const slots: Array<{ entryType: 'lunch' | 'dinner'; preset: PresetRecipe }> = [
        { entryType: 'lunch', preset: lunchPresets[i % lunchPresets.length]! },
        { entryType: 'dinner', preset: dinnerPresets[i % dinnerPresets.length]! },
      ];
      for (const s of slots) {
        const key = `${date}|${s.entryType}`;
        if (occupiedKeys.has(key)) {
          skippedSlots++;
          continue;
        }
        const rec = resolvePresetRecipe(s.preset);
        if (!rec?.id) continue;
        const postPlan = await client.authedJson(token, 'POST', '/api/households/mealplans', {
          date,
          entryType: s.entryType,
          title: '',
          text: '',
          recipeId: String(rec.id),
        });
        if (postPlan.status === 201) {
          occupiedKeys.add(key);
          added.push({
            date,
            entryType: s.entryType,
            recipeId: String(rec.id),
            recipeName: String(rec.name || ''),
          });
        }
      }
    }

    return {
      status: 200,
      payload: {
        ok: true,
        imported: importRes.payload,
        addedCount: added.length,
        skippedSlots,
        added,
        weekRange: { start: week[0], end: week[6] },
      },
    };
  }

  // 4. GET /api/studio/shopping
  if (pathname === '/api/studio/shopping' && method === 'GET') {
    const listsRes = await client.authedJson(token, 'GET', '/api/households/shopping/lists?perPage=50');
    const lists = Array.isArray((listsRes.json as Record<string, unknown>)?.items)
      ? ([...((listsRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)].sort((a, b) =>
          String(b.updatedAt || b.createdAt || '').localeCompare(String(a.updatedAt || a.createdAt || ''))
        ))
      : [];

    const requestedListId = query.get('listId') || '';
    const activeSummary = lists.find((l) => String(l.id) === requestedListId) || lists[0] || null;

    let activeList: Record<string, unknown> | null = null;
    const grouped: Record<SmartCategory, Array<Record<string, unknown>>> = {
      produce: [],
      protein: [],
      pantry: [],
      other: [],
    };

    if (activeSummary?.id) {
      const detailRes = await client.authedJson(
        token,
        'GET',
        `/api/households/shopping/lists/${encodeURIComponent(String(activeSummary.id))}`
      );
      if (detailRes.status === 200 && detailRes.json && typeof detailRes.json === 'object') {
        const d = detailRes.json as Record<string, unknown>;
        const rawItems = Array.isArray(d.listItems) ? (d.listItems as Array<Record<string, unknown>>) : [];
        const items = rawItems.map((it) => {
          const display = String(it.display || it.note || '');
          const category = classifyIngredient(display);
          const norm = {
            id: String(it.id || ''),
            display,
            note: String(it.note || ''),
            checked: Boolean(it.checked),
            category,
          };
          grouped[category].push(norm);
          return norm;
        });
        const checkedCount = items.filter((i) => i.checked).length;
        activeList = {
          id: String(d.id || ''),
          name: String(d.name || ''),
          items,
          grouped,
          progress: {
            checked: checkedCount,
            total: items.length,
            percent: items.length > 0 ? Math.round((checkedCount / items.length) * 100) : 0,
          },
        };
      }
    }

    return {
      status: 200,
      payload: {
        ok: true,
        lists: lists.map((l) => ({ id: String(l.id || ''), name: String(l.name || '') })),
        activeList,
      },
    };
  }

  // 5. POST /api/studio/shopping/generate
  if (pathname === '/api/studio/shopping/generate' && method === 'POST') {
    const res = await handleActionBridge(supervisor, client, 'generate_shopping_list', body, callerAuthHeader);
    return { status: 'ok' in res ? 200 : 400, payload: res };
  }

  // 6. POST /api/studio/shopping/toggle
  if (pathname === '/api/studio/shopping/toggle' && method === 'POST') {
    const res = await handleActionBridge(supervisor, client, 'toggle_shopping_item', body, callerAuthHeader);
    return { status: 'ok' in res ? 200 : 400, payload: res };
  }

  // 7. GET /api/studio/backup/export
  if (pathname === '/api/studio/backup/export' && method === 'GET') {
    const lang = query.get('lang') === 'en' ? 'en' : 'zh';
    const recListRes = await client.authedJson(token, 'GET', '/api/recipes?perPage=100');
    const summaries = Array.isArray((recListRes.json as Record<string, unknown>)?.items)
      ? ((recListRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];

    const recipes: Array<Record<string, unknown>> = [];
    for (const s of summaries) {
      const slug = String(s.slug || '');
      if (!slug) continue;
      const detail = await client.authedJson(token, 'GET', `/api/recipes/${encodeURIComponent(slug)}`);
      if (detail.status === 200 && detail.json && typeof detail.json === 'object') {
        const d = detail.json as Record<string, unknown>;
        const ings = Array.isArray(d.recipeIngredient)
          ? (d.recipeIngredient as Array<Record<string, unknown>>)
              .map((i) => String(i.display || i.note || i.originalText || '').trim())
              .filter(Boolean)
          : [];
        const steps = Array.isArray(d.recipeInstructions)
          ? (d.recipeInstructions as Array<Record<string, unknown>>)
              .map((st) => String(st.text || '').trim())
              .filter(Boolean)
          : [];
        recipes.push({
          name: String(d.name || ''),
          slug,
          description: String(d.description || ''),
          ingredients: ings,
          instructions: steps,
        });
      }
    }

    const week = getCurrentWeekDates();
    const planRes = await client.authedJson(
      token,
      'GET',
      `/api/households/mealplans?start_date=${week[0]}&end_date=${week[6]}&include_week_entries=true&perPage=100`
    );
    const planItems = Array.isArray((planRes.json as Record<string, unknown>)?.items)
      ? ((planRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];

    const mealPlans = planItems.map((p) => ({
      date: String(p.date || ''),
      entryType: String(p.entryType || 'dinner'),
      recipeName: String((p.recipe as Record<string, unknown> | null)?.name || p.title || ''),
      recipeSlug: String((p.recipe as Record<string, unknown> | null)?.slug || ''),
    }));

    const backup = {
      schema: 'dopame-mealie-backup/v1',
      exportedAt: new Date().toISOString(),
      weekRange: { start: week[0], end: week[6] },
      recipes,
      mealPlans,
    };

    const mdLines: string[] = [
      lang === 'en'
        ? `# Mealie Weekly Menu (${week[0]} to ${week[6]})`
        : `# Mealie 本周膳食菜单（${week[0]} 至 ${week[6]}）`,
      '',
      lang === 'en' ? '## Scheduled Meals' : '## 本周排期',
      ...(mealPlans.length > 0
        ? mealPlans.map((m) => `- **${m.date}** [${m.entryType}]: ${m.recipeName}`)
        : [lang === 'en' ? '- (No meals scheduled yet)' : '- （暂未安排膳食计划）']),
      '',
      lang === 'en' ? `## Recipes (${recipes.length})` : `## 菜谱详情（共 ${recipes.length} 道）`,
    ];
    for (const r of recipes) {
      mdLines.push('', `### ${r.name}`);
      if (r.description) mdLines.push(`> ${r.description}`);
      mdLines.push('', lang === 'en' ? '**Ingredients**' : '**食材**');
      for (const ing of r.ingredients as string[]) mdLines.push(`- ${ing}`);
      mdLines.push('', lang === 'en' ? '**Steps**' : '**做法**');
      (r.instructions as string[]).forEach((st, idx) => mdLines.push(`${idx + 1}. ${st}`));
    }

    return {
      status: 200,
      payload: { ok: true, backup, markdown: mdLines.join('\n') },
    };
  }

  // 8. POST /api/studio/backup/import
  if (pathname === '/api/studio/backup/import' && method === 'POST') {
    const candidate = body.backup && typeof body.backup === 'object' ? (body.backup as Record<string, unknown>) : body;
    if (candidate.schema !== 'dopame-mealie-backup/v1' || !Array.isArray(candidate.recipes)) {
      return {
        status: 400,
        payload: {
          ok: false,
          error: 'Invalid backup format: expected { schema: "dopame-mealie-backup/v1", recipes: [...] }.',
        },
      };
    }

    const existingRes = await client.authedJson(token, 'GET', '/api/recipes?perPage=200');
    const existingItems = Array.isArray((existingRes.json as Record<string, unknown>)?.items)
      ? ((existingRes.json as Record<string, unknown>).items as Array<Record<string, unknown>>)
      : [];
    const existingNames = new Set(existingItems.map((r) => String(r.name || '').toLowerCase()));

    let createdCount = 0;
    let skippedCount = 0;
    let failedCount = 0;
    const details: Array<Record<string, unknown>> = [];

    for (const raw of candidate.recipes as unknown[]) {
      if (!raw || typeof raw !== 'object') {
        failedCount++;
        details.push({ status: 'failed', reason: 'Recipe entry is not an object' });
        continue;
      }
      const item = raw as Record<string, unknown>;
      const name = typeof item.name === 'string' ? item.name.trim() : '';
      if (!name) {
        failedCount++;
        details.push({ status: 'failed', reason: 'Missing recipe name' });
        continue;
      }
      if (existingNames.has(name.toLowerCase())) {
        skippedCount++;
        details.push({ name, status: 'skipped', reason: 'Already exists' });
        continue;
      }
      const ingredients = Array.isArray(item.ingredients)
        ? item.ingredients.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];
      const instructions = Array.isArray(item.instructions)
        ? item.instructions.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
        : [];

      try {
        const res = await createRecipeInMealie(client, token, {
          name,
          description: typeof item.description === 'string' ? item.description : '',
          ingredients: ingredients.length > 0 ? ingredients : [name],
          instructions: instructions.length > 0 ? instructions : [name],
          generateImage: true,
        });
        existingNames.add(name.toLowerCase());
        createdCount++;
        details.push({ name, slug: res.slug, status: 'created' });
      } catch (err) {
        failedCount++;
        details.push({
          name,
          status: 'failed',
          reason: err instanceof Error ? err.message : String(err),
        });
      }
    }

    return {
      status: 200,
      payload: { ok: true, createdCount, skippedCount, failedCount, details },
    };
  }

  return { status: 404, payload: { ok: false, error: `Unknown studio endpoint: ${method} ${pathname}` } };
}

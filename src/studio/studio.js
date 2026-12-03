(function () {
  'use strict';

  var LANG_KEY = 'dopame_mealie_lang';
  var LIST_KEY = 'dopame_mealie_shopping_list_id';

  var I18N = {
    zh: {
      pageTitle: 'Mealie 厨房工作台',
      title: 'Mealie 厨房工作台',
      subtitle: '快捷预设菜谱、智能分类采购、备份迁移与实时运行监控',
      backToMealie: '返回 Mealie 主界面',
      langToggle: '中文 / EN',
      langToggleAria: '切换界面语言（中文 / English）',
      tabsLabel: '厨房工作台功能标签',
      navLabel: '工作台导航',
      tabPresets: '1. 预设菜谱与一周速排',
      tabShopping: '2. 智能购物清单',
      tabBackup: '3. 备份与导入导出',
      tabHealth: '4. 运行监控',
      hPresets: '家常预设菜谱库与一周膳食速排',
      pPresets: '内置 6 道中/西经典家常菜（自动生成配图），支持一键入库并自动排满本周午餐与晚餐。',
      btnImportAll: '一键导入全部预设',
      btnAutoPlan: '一键排满本周膳食计划',
      btnImportOne: '一键导入菜谱',
      btnViewRecipe: '查看菜谱',
      importedTag: '已入库',
      notImportedTag: '未导入',
      cuisineZh: '中式家常',
      cuisineWestern: '西式简餐',
      hWeekSchedule: '本周膳食排期总览',
      emptySchedule: '本周暂未排期，可点击「一键排满本周膳食计划」快速生成。',
      slotLunch: '午餐',
      slotDinner: '晚餐',
      slotBreakfast: '早餐',
      slotSide: '配菜',
      hShopping: '智能购物清单分类聚合与一键导出',
      pShopping: '自动将清单食材归类为蔬果生鲜、肉蛋奶、调味干货与其他，实时同步勾选状态并支持导出采购单。',
      selectListLabel: '选择购物清单',
      noListsOpt: '暂无购物清单',
      btnGenFromPlan: '从本周膳食计划生成清单',
      btnCopyMd: '复制 Markdown 采购单',
      btnDownloadMd: '下载 .md',
      progressLabel: '采购完成进度',
      progressAria: '购物清单采购完成进度',
      catProduce: '蔬果生鲜',
      catProtein: '肉蛋奶',
      catPantry: '调味干货',
      catOther: '其他',
      catEmpty: '暂无此分类食材',
      hBackup: '菜谱与膳食计划 JSON / Markdown 备份迁移中心',
      pBackup: '导出全部菜谱与本周计划为标准 dopame-mealie-backup/v1 JSON 或可打印 Markdown，并支持校验导入恢复。',
      btnExport: '生成最新备份',
      btnDownloadJson: '下载 JSON 备份',
      btnDownloadMenuMd: '下载周菜单 Markdown',
      hExportPreview: '备份导出预览',
      lblExportJson: 'JSON 备份内容（dopame-mealie-backup/v1）',
      lblExportMd: 'Markdown 周菜单预览',
      hImportRestore: '粘贴 JSON 校验并导入恢复',
      btnLoadSample: '填充示例菜谱 JSON',
      lblImportJson: '粘贴 dopame-mealie-backup/v1 JSON 数据',
      btnImportBackup: '校验并导入菜谱',
      hHealth: 'Mealie 实时运行监控与存储面板',
      pHealth: '实时查看 FastAPI 状态、AF_UNIX Socket、SQLite WAL 体积、菜谱图片占用与后端日志。',
      lblAutoRefresh: '5 秒自动刷新',
      btnRefreshHealth: '立即刷新',
      btnRestartBackend: '重启 FastAPI 后端',
      hRecentLogs: 'FastAPI 最近运行日志摘要',
      logsAria: 'FastAPI 最近运行日志',
      mStatus: 'FastAPI 状态',
      mStatusOk: '运行正常',
      mStatusWait: '启动中',
      mTransport: '通信通道',
      mPidStartup: '进程 PID / 启动耗时',
      mSqlite: 'SQLite 数据库 (WAL)',
      mWalEnabled: 'WAL 已启用',
      mWalOff: '非 WAL',
      mStorage: '菜谱图片存储',
      mDataDir: '数据目录 ($ACDE_APP_DATA)',
      msgImporting: '正在导入菜谱并生成配图…',
      msgImportedDone: function (c, s) { return '预设导入完成：新增 ' + c + ' 道，跳过已存在 ' + s + ' 道。'; },
      msgAutoPlanStart: '正在一键排满本周膳食计划…',
      msgAutoPlanDone: function (a, s) { return '本周膳食速排完成：新增 ' + a + ' 餐，跳过已有排期 ' + s + ' 餐。'; },
      msgGenListStart: '正在从本周膳食计划生成智能购物清单…',
      msgGenListDone: function (name, n) { return '已生成购物清单「' + name + '」，共聚合 ' + n + ' 项食材。'; },
      msgCopiedMd: '已复制 Markdown 采购单到剪贴板。',
      msgExportReady: function (r, p) { return '备份已生成：共 ' + r + ' 道菜谱、' + p + ' 条本周计划。'; },
      msgImportInvalidJson: 'JSON 格式错误，请检查语法后再导入。',
      msgImportResult: function (c, s, f) { return '导入完成：新建 ' + c + ' 道，跳过重复 ' + s + ' 道，失败 ' + f + ' 道。'; },
      msgRestarting: '正在优雅重启 FastAPI 后端…',
      msgRestarted: function (pid, ms) { return 'FastAPI 重启成功（新 PID: ' + pid + '，启动耗时 ' + ms + ' ms）。'; },
      defaultListName: '本周智能采购清单',
      sampleRecipeName: '清蒸鲈鱼（备份导入测试）',
      sampleRecipeDesc: '通过 dopame-mealie-backup/v1 JSON 迁移导入的示例菜谱。',
      sampleIngs: ['鲈鱼 1 条', '姜丝 20 克', '蒸鱼豉油 2 汤匙'],
      sampleSteps: ['鲈鱼洗净改花刀，铺上姜丝和葱段。', '水开后大火蒸 8 分钟，倒掉蒸鱼汤汁。', '淋入蒸鱼豉油，浇热油激香葱丝即可。'],
      recipesCountSuffix: '道菜谱',
      plansCountSuffix: '条计划',
      imagesSummary: function (dirs, imgs) { return dirs + ' 个菜谱目录 · ' + imgs + ' 张图片'; },
      checkedAtPrefix: '刷新于 ',
    },
    en: {
      pageTitle: 'Mealie Kitchen Studio',
      title: 'Mealie Kitchen Studio',
      subtitle: 'Curated recipe presets, smart shopping categories, JSON/Markdown backup & live health monitor',
      backToMealie: 'Back to Mealie',
      langToggle: '中文 / EN',
      langToggleAria: 'Switch language (Chinese / English)',
      tabsLabel: 'Kitchen Studio Feature Tabs',
      navLabel: 'Studio Navigation',
      tabPresets: '1. Presets & Week Planner',
      tabShopping: '2. Smart Shopping',
      tabBackup: '3. Backup & I/O',
      tabHealth: '4. System Health',
      hPresets: 'Homestyle Recipe Presets & 1-Click Weekly Planner',
      pPresets: 'Includes 6 curated Chinese & Western dishes with auto-generated artwork. Import recipes or fill this week in one click.',
      btnImportAll: 'Import All Presets',
      btnAutoPlan: 'Auto-Fill Week Meal Plan',
      btnImportOne: 'Import Recipe',
      btnViewRecipe: 'Open Recipe',
      importedTag: 'Imported',
      notImportedTag: 'Not Imported',
      cuisineZh: 'Chinese Homestyle',
      cuisineWestern: 'Western Classic',
      hWeekSchedule: 'This Week Meal Schedule',
      emptySchedule: 'No meals scheduled for this week yet. Click "Auto-Fill Week Meal Plan" to populate.',
      slotLunch: 'Lunch',
      slotDinner: 'Dinner',
      slotBreakfast: 'Breakfast',
      slotSide: 'Side',
      hShopping: 'Smart Categorized Shopping List & Export',
      pShopping: 'Groups Mealie shopping items into Produce, Protein & Dairy, Pantry & Spices, and Other with live check sync and Markdown export.',
      selectListLabel: 'Select shopping list',
      noListsOpt: 'No shopping lists yet',
      btnGenFromPlan: 'Generate from Week Plan',
      btnCopyMd: 'Copy Markdown List',
      btnDownloadMd: 'Download .md',
      progressLabel: 'Shopping Progress',
      progressAria: 'Shopping list completion progress',
      catProduce: 'Produce & Fresh',
      catProtein: 'Meat, Eggs & Dairy',
      catPantry: 'Pantry & Seasoning',
      catOther: 'Other',
      catEmpty: 'No items in this category',
      hBackup: 'Recipe & Meal Plan JSON / Markdown Backup Center',
      pBackup: 'Export all recipes and this week meal plan as dopame-mealie-backup/v1 JSON or printable Markdown, and validate/import JSON backups.',
      btnExport: 'Generate Fresh Backup',
      btnDownloadJson: 'Download JSON Backup',
      btnDownloadMenuMd: 'Download Weekly Menu .md',
      hExportPreview: 'Export Preview',
      lblExportJson: 'JSON Backup Payload (dopame-mealie-backup/v1)',
      lblExportMd: 'Printable Markdown Weekly Menu',
      hImportRestore: 'Validate & Restore from JSON',
      btnLoadSample: 'Load Sample Recipe JSON',
      lblImportJson: 'Paste dopame-mealie-backup/v1 JSON payload',
      btnImportBackup: 'Validate & Import Recipes',
      hHealth: 'Mealie Live Runtime & Storage Monitor',
      pHealth: 'Inspect FastAPI readiness, AF_UNIX socket, SQLite WAL size, recipe image storage, and recent backend logs.',
      lblAutoRefresh: '5s Auto-Refresh',
      btnRefreshHealth: 'Refresh Now',
      btnRestartBackend: 'Restart FastAPI Backend',
      hRecentLogs: 'Recent FastAPI Runtime Logs',
      logsAria: 'Recent FastAPI runtime logs',
      mStatus: 'FastAPI Status',
      mStatusOk: 'Healthy',
      mStatusWait: 'Starting',
      mTransport: 'IPC Transport',
      mPidStartup: 'Process PID / Startup',
      mSqlite: 'SQLite Database (WAL)',
      mWalEnabled: 'WAL Active',
      mWalOff: 'Non-WAL',
      mStorage: 'Recipe Image Storage',
      mDataDir: 'App Data Directory',
      msgImporting: 'Importing recipes and generating dish artwork...',
      msgImportedDone: function (c, s) { return 'Preset import finished: created ' + c + ', skipped ' + s + ' existing.'; },
      msgAutoPlanStart: 'Auto-filling this week lunch and dinner meal plan...',
      msgAutoPlanDone: function (a, s) { return 'Weekly meal plan updated: added ' + a + ' meals, skipped ' + s + ' occupied slots.'; },
      msgGenListStart: 'Generating categorized shopping list from this week meal plan...',
      msgGenListDone: function (name, n) { return 'Generated shopping list "' + name + '" with ' + n + ' items.'; },
      msgCopiedMd: 'Markdown shopping list copied to clipboard.',
      msgExportReady: function (r, p) { return 'Backup ready: ' + r + ' recipes, ' + p + ' scheduled meals.'; },
      msgImportInvalidJson: 'Invalid JSON syntax. Please check the payload before importing.',
      msgImportResult: function (c, s, f) { return 'Import finished: created ' + c + ', skipped ' + s + ', failed ' + f + '.'; },
      msgRestarting: 'Gracefully restarting Mealie FastAPI backend...',
      msgRestarted: function (pid, ms) { return 'FastAPI restarted cleanly (PID ' + pid + ', startup ' + ms + ' ms).'; },
      defaultListName: 'Weekly Smart Groceries',
      sampleRecipeName: 'Steamed Sea Bass (Backup Import Demo)',
      sampleRecipeDesc: 'Sample recipe imported via dopame-mealie-backup/v1 JSON backup tool.',
      sampleIngs: ['1 whole sea bass', '20g sliced ginger', '2 tbsp soy sauce'],
      sampleSteps: ['Clean sea bass and top with sliced ginger and scallions.', 'Steam over high heat for 8 minutes and discard excess water.', 'Drizzle soy sauce and hot sesame oil before serving.'],
      recipesCountSuffix: 'recipes',
      plansCountSuffix: 'meals',
      imagesSummary: function (dirs, imgs) { return dirs + ' recipe dirs · ' + imgs + ' images'; },
      checkedAtPrefix: 'Updated ',
    },
  };

  function resolveInitialLang() {
    var params = new URLSearchParams(window.location.search);
    var q = params.get('lang');
    if (q === 'en' || q === 'zh') {
      try { window.localStorage.setItem(LANG_KEY, q); } catch (e) {}
      return q;
    }
    try {
      var saved = window.localStorage.getItem(LANG_KEY);
      if (saved === 'en' || saved === 'zh') return saved;
    } catch (e) {}
    return 'zh';
  }

  var state = {
    lang: resolveInitialLang(),
    activeTab: 'presets',
    presetsData: null,
    shoppingData: null,
    selectedListId: (function () { try { return window.localStorage.getItem(LIST_KEY) || ''; } catch (e) { return ''; } })(),
    backupData: null,
    healthData: null,
    autoRefresh: false,
    autoTimer: null,
  };

  function t() {
    return I18N[state.lang] || I18N.zh;
  }

  function getAuthHeaders() {
    var headers = { 'Content-Type': 'application/json' };
    try {
      var m = document.cookie.match(/(?:^|;\s*)mealie\.access_token=([^;]+)/);
      if (m && m[1]) headers.Authorization = 'Bearer ' + decodeURIComponent(m[1]);
    } catch (e) {}
    return headers;
  }

  function showStatus(msg) {
    var el = document.getElementById('status-banner');
    var err = document.getElementById('error-banner');
    err.hidden = true;
    el.textContent = msg;
    el.hidden = !msg;
  }

  function showError(msg) {
    var el = document.getElementById('error-banner');
    el.textContent = msg;
    el.hidden = !msg;
  }

  function formatBytes(bytes) {
    if (!bytes || bytes <= 0) return '0 B';
    if (bytes < 1024) return bytes + ' B';
    if (bytes < 1024 * 1024) return (bytes / 1024).toFixed(1) + ' KB';
    return (bytes / (1024 * 1024)).toFixed(2) + ' MB';
  }

  function downloadText(filename, content, mime) {
    var blob = new Blob([content], { type: mime || 'text/plain;charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(function () { URL.revokeObjectURL(url); }, 1000);
  }

  async function apiFetch(url, opts) {
    var res = await fetch(url, Object.assign({ headers: getAuthHeaders() }, opts || {}));
    var data = await res.json().catch(function () { return null; });
    if (!res.ok) {
      var msg = (data && (data.error && data.error.message || data.error || data.detail)) || ('HTTP ' + res.status);
      throw new Error(String(msg));
    }
    return data;
  }

  function applyStaticTranslations() {
    var d = t();
    document.documentElement.lang = state.lang;
    document.title = d.pageTitle;
    document.getElementById('studio-title').textContent = d.title;
    document.getElementById('studio-subtitle').textContent = d.subtitle;
    document.getElementById('link-back-mealie').textContent = d.backToMealie;
    var langBtn = document.getElementById('btn-lang-toggle');
    langBtn.textContent = d.langToggle;
    langBtn.setAttribute('aria-label', d.langToggleAria);
    document.querySelector('.header-actions').setAttribute('aria-label', d.navLabel);
    document.getElementById('studio-tabs').setAttribute('aria-label', d.tabsLabel);

    document.getElementById('tab-presets').textContent = d.tabPresets;
    document.getElementById('tab-shopping').textContent = d.tabShopping;
    document.getElementById('tab-backup').textContent = d.tabBackup;
    document.getElementById('tab-health').textContent = d.tabHealth;

    document.getElementById('h-presets').textContent = d.hPresets;
    document.getElementById('p-presets').textContent = d.pPresets;
    document.getElementById('btn-import-all-presets').textContent = d.btnImportAll;
    document.getElementById('btn-auto-plan-week').textContent = d.btnAutoPlan;
    document.getElementById('h-week-schedule').textContent = d.hWeekSchedule;

    document.getElementById('h-shopping').textContent = d.hShopping;
    document.getElementById('p-shopping').textContent = d.pShopping;
    document.getElementById('lbl-select-list').textContent = d.selectListLabel;
    document.getElementById('select-shopping-list').setAttribute('aria-label', d.selectListLabel);
    document.getElementById('btn-generate-from-plan').textContent = d.btnGenFromPlan;
    document.getElementById('btn-copy-shopping-md').textContent = d.btnCopyMd;
    document.getElementById('btn-download-shopping-md').textContent = d.btnDownloadMd;
    document.getElementById('shopping-progress-label').textContent = d.progressLabel;
    document.getElementById('shopping-progressbar').setAttribute('aria-label', d.progressAria);

    document.getElementById('h-backup').textContent = d.hBackup;
    document.getElementById('p-backup').textContent = d.pBackup;
    document.getElementById('btn-export-backup').textContent = d.btnExport;
    document.getElementById('btn-download-json').textContent = d.btnDownloadJson;
    document.getElementById('btn-download-menu-md').textContent = d.btnDownloadMenuMd;
    document.getElementById('h-export-preview').textContent = d.hExportPreview;
    document.getElementById('lbl-export-json').textContent = d.lblExportJson;
    document.getElementById('lbl-export-md').textContent = d.lblExportMd;
    document.getElementById('h-import-restore').textContent = d.hImportRestore;
    document.getElementById('btn-load-sample-import').textContent = d.btnLoadSample;
    document.getElementById('lbl-import-json').textContent = d.lblImportJson;
    document.getElementById('btn-import-backup').textContent = d.btnImportBackup;

    document.getElementById('h-health').textContent = d.hHealth;
    document.getElementById('p-health').textContent = d.pHealth;
    document.getElementById('lbl-auto-refresh').textContent = d.lblAutoRefresh;
    document.getElementById('btn-refresh-health').textContent = d.btnRefreshHealth;
    document.getElementById('btn-restart-backend').textContent = d.btnRestartBackend;
    document.getElementById('h-recent-logs').textContent = d.hRecentLogs;
    document.getElementById('health-logs-pre').setAttribute('aria-label', d.logsAria);
  }

  function renderPresets() {
    var d = t();
    var grid = document.getElementById('presets-grid');
    var sched = document.getElementById('week-schedule-list');
    var rangeEl = document.getElementById('week-range-badge');
    grid.innerHTML = '';
    sched.innerHTML = '';

    if (!state.presetsData) return;
    var wr = state.presetsData.weekRange;
    if (wr) rangeEl.textContent = wr.start + ' ~ ' + wr.end;

    (state.presetsData.presets || []).forEach(function (p) {
      var card = document.createElement('article');
      card.className = 'preset-card';
      var name = state.lang === 'en' ? p.nameEn : p.nameZh;
      var desc = state.lang === 'en' ? p.descriptionEn : p.descriptionZh;
      var ings = state.lang === 'en' ? p.ingredientsEn : p.ingredientsZh;
      var cuisineLabel = p.cuisine === 'zh' ? d.cuisineZh : d.cuisineWestern;

      var top = document.createElement('div');
      top.className = 'preset-top';
      var h = document.createElement('h3');
      h.className = 'preset-name';
      h.textContent = name;
      var badge = document.createElement('span');
      badge.className = 'pill ' + (p.imported ? 'pill-success' : 'pill-neutral');
      badge.textContent = p.imported ? d.importedTag : d.notImportedTag;
      top.appendChild(h);
      top.appendChild(badge);

      var pDesc = document.createElement('p');
      pDesc.className = 'preset-desc';
      pDesc.textContent = desc;

      var ingBox = document.createElement('div');
      ingBox.className = 'preset-ings';
      ingBox.textContent = ings.join(' · ');

      var foot = document.createElement('div');
      foot.className = 'preset-foot';
      var meta = document.createElement('span');
      meta.className = 'pill pill-primary';
      meta.textContent = cuisineLabel + ' · ' + p.prepTime + '+' + p.cookTime;

      var actionWrap = document.createElement('div');
      actionWrap.style.display = 'flex';
      actionWrap.style.gap = '6px';

      if (p.imported && p.existingSlug) {
        var viewLink = document.createElement('a');
        viewLink.className = 'btn btn-outline btn-sm';
        viewLink.href = '/g/home/r/' + encodeURIComponent(p.existingSlug);
        viewLink.textContent = d.btnViewRecipe;
        actionWrap.appendChild(viewLink);
      } else {
        var importBtn = document.createElement('button');
        importBtn.type = 'button';
        importBtn.className = 'btn btn-primary btn-sm';
        importBtn.textContent = d.btnImportOne;
        importBtn.setAttribute('aria-label', d.btnImportOne + ': ' + name);
        importBtn.addEventListener('click', function () {
          importPresets([p.id]);
        });
        actionWrap.appendChild(importBtn);
      }

      foot.appendChild(meta);
      foot.appendChild(actionWrap);
      card.appendChild(top);
      card.appendChild(pDesc);
      card.appendChild(ingBox);
      card.appendChild(foot);
      grid.appendChild(card);
    });

    var plans = state.presetsData.weekPlans || [];
    var presetNameMap = {};
    (state.presetsData.presets || []).forEach(function (p) {
      if (p.nameZh) presetNameMap[p.nameZh] = state.lang === 'en' ? p.nameEn : p.nameZh;
      if (p.nameEn) presetNameMap[p.nameEn] = state.lang === 'en' ? p.nameEn : p.nameZh;
    });
    if (plans.length === 0) {
      var empty = document.createElement('p');
      empty.className = 'empty-msg';
      empty.textContent = d.emptySchedule;
      sched.appendChild(empty);
    } else {
      var slotMap = { lunch: d.slotLunch, dinner: d.slotDinner, breakfast: d.slotBreakfast, side: d.slotSide };
      plans.slice(0, 14).forEach(function (pl) {
        var row = document.createElement('div');
        row.className = 'schedule-item';
        var left = document.createElement('span');
        left.textContent = pl.date + ' · ' + (slotMap[pl.entryType] || pl.entryType);
        var right = document.createElement('strong');
        right.textContent = presetNameMap[pl.recipeName] || pl.recipeName || '-';
        row.appendChild(left);
        row.appendChild(right);
        sched.appendChild(row);
      });
    }
  }

  function buildShoppingMarkdown() {
    var d = t();
    if (!state.shoppingData || !state.shoppingData.activeList) return '';
    var list = state.shoppingData.activeList;
    var catMeta = [
      ['produce', d.catProduce],
      ['protein', d.catProtein],
      ['pantry', d.catPantry],
      ['other', d.catOther],
    ];
    var lines = ['# ' + list.name, ''];
    catMeta.forEach(function (pair) {
      var items = (list.grouped && list.grouped[pair[0]]) || [];
      if (items.length === 0) return;
      lines.push('## ' + pair[1]);
      items.forEach(function (it) {
        lines.push('- [' + (it.checked ? 'x' : ' ') + '] ' + it.display);
      });
      lines.push('');
    });
    return lines.join('\n');
  }

  function renderShopping() {
    var d = t();
    var sel = document.getElementById('select-shopping-list');
    var grid = document.getElementById('shopping-categories-grid');
    var stat = document.getElementById('shopping-progress-stat');
    var fill = document.getElementById('shopping-progress-fill');
    var bar = document.getElementById('shopping-progressbar');

    sel.innerHTML = '';
    grid.innerHTML = '';

    var lists = (state.shoppingData && state.shoppingData.lists) || [];
    if (lists.length === 0) {
      var opt = document.createElement('option');
      opt.value = '';
      opt.textContent = d.noListsOpt;
      sel.appendChild(opt);
    } else {
      lists.forEach(function (l) {
        var opt = document.createElement('option');
        opt.value = l.id;
        opt.textContent = l.name;
        if (state.shoppingData.activeList && state.shoppingData.activeList.id === l.id) {
          opt.selected = true;
        }
        sel.appendChild(opt);
      });
    }

    var active = state.shoppingData && state.shoppingData.activeList;
    var prog = (active && active.progress) || { checked: 0, total: 0, percent: 0 };
    stat.textContent = prog.checked + ' / ' + prog.total + ' (' + prog.percent + '%)';
    fill.style.width = prog.percent + '%';
    bar.setAttribute('aria-valuenow', String(prog.percent));

    var cats = [
      { key: 'produce', title: d.catProduce },
      { key: 'protein', title: d.catProtein },
      { key: 'pantry', title: d.catPantry },
      { key: 'other', title: d.catOther },
    ];

    cats.forEach(function (c) {
      var card = document.createElement('div');
      card.className = 'card';
      var head = document.createElement('div');
      head.className = 'card-head';
      var h = document.createElement('h3');
      h.className = 'card-title';
      h.textContent = c.title;
      var items = (active && active.grouped && active.grouped[c.key]) || [];
      var cnt = document.createElement('span');
      cnt.className = 'pill pill-neutral';
      cnt.textContent = String(items.length);
      head.appendChild(h);
      head.appendChild(cnt);
      card.appendChild(head);

      if (items.length === 0) {
        var empty = document.createElement('p');
        empty.className = 'empty-msg';
        empty.textContent = d.catEmpty;
        card.appendChild(empty);
      } else {
        var ul = document.createElement('ul');
        ul.className = 'cat-list';
        items.forEach(function (it) {
          var li = document.createElement('li');
          var lbl = document.createElement('label');
          lbl.className = 'shop-row' + (it.checked ? ' is-checked' : '');
          var cb = document.createElement('input');
          cb.type = 'checkbox';
          cb.checked = Boolean(it.checked);
          cb.setAttribute('aria-label', it.display);
          cb.addEventListener('change', function () {
            toggleShoppingItem(it.id, cb.checked);
          });
          var txt = document.createElement('span');
          txt.className = 'shop-text';
          txt.textContent = it.display;
          lbl.appendChild(cb);
          lbl.appendChild(txt);
          li.appendChild(lbl);
          ul.appendChild(li);
        });
        card.appendChild(ul);
      }
      grid.appendChild(card);
    });
  }

  function renderBackup() {
    var d = t();
    var jsonEl = document.getElementById('backup-export-json');
    var mdEl = document.getElementById('backup-export-md');
    var badge = document.getElementById('export-stats-badge');
    if (!state.backupData) return;
    var b = state.backupData.backup;
    jsonEl.value = JSON.stringify(b, null, 2);
    mdEl.value = state.backupData.markdown || '';
    badge.textContent =
      (b.recipes ? b.recipes.length : 0) + ' ' + d.recipesCountSuffix + ' · ' +
      (b.mealPlans ? b.mealPlans.length : 0) + ' ' + d.plansCountSuffix;
  }

  function renderHealth() {
    var d = t();
    var grid = document.getElementById('health-metrics-grid');
    var logsPre = document.getElementById('health-logs-pre');
    var checkedAt = document.getElementById('health-checked-at');
    grid.innerHTML = '';

    var h = state.healthData;
    if (!h) return;

    var cards = [
      {
        label: d.mStatus,
        value: h.ready ? d.mStatusOk : d.mStatusWait,
        sub: h.baseUrl || '',
        pillClass: h.ready ? 'pill-success' : 'pill-danger',
      },
      {
        label: d.mTransport,
        value: String(h.mode || '-').toUpperCase(),
        sub: h.socketPath || (h.port ? '127.0.0.1:' + h.port : '-'),
      },
      {
        label: d.mPidStartup,
        value: 'PID ' + (h.pid || '-'),
        sub: (h.startupMs != null ? h.startupMs + ' ms' : '-'),
      },
      {
        label: d.mSqlite,
        value: formatBytes(h.sqlite && h.sqlite.sizeBytes),
        sub: (h.sqlite && h.sqlite.walMode ? d.mWalEnabled : d.mWalOff),
      },
      {
        label: d.mStorage,
        value: formatBytes(h.storage && h.storage.totalBytes),
        sub: d.imagesSummary(
          (h.storage && h.storage.recipeDirsCount) || 0,
          (h.storage && h.storage.imageFilesCount) || 0
        ),
      },
      {
        label: d.mDataDir,
        value: h.sqlite && h.sqlite.exists ? 'mealie.db' : '-',
        sub: h.dataDir || '',
      },
    ];

    cards.forEach(function (c) {
      var el = document.createElement('div');
      el.className = 'metric-card';
      var l = document.createElement('div');
      l.className = 'metric-label';
      l.textContent = c.label;
      var v = document.createElement('div');
      v.className = 'metric-value';
      if (c.pillClass) {
        var p = document.createElement('span');
        p.className = 'pill ' + c.pillClass;
        p.textContent = c.value;
        v.appendChild(p);
      } else {
        v.textContent = c.value;
      }
      var s = document.createElement('div');
      s.className = 'metric-sub';
      s.textContent = c.sub;
      el.appendChild(l);
      el.appendChild(v);
      el.appendChild(s);
      grid.appendChild(el);
    });

    logsPre.textContent = (h.recentLogs || []).slice(-40).join('\n') || '(no logs yet)';
    checkedAt.textContent = d.checkedAtPrefix + new Date().toLocaleTimeString();
  }

  async function loadPresets() {
    state.presetsData = await apiFetch('/api/studio/presets');
    renderPresets();
  }

  async function importPresets(presetIds) {
    var d = t();
    showStatus(d.msgImporting);
    try {
      var res = await apiFetch('/api/studio/presets/import', {
        method: 'POST',
        body: JSON.stringify({ lang: state.lang, presetIds: presetIds }),
      });
      showStatus(d.msgImportedDone(res.createdCount, res.skippedCount));
      await loadPresets();
    } catch (err) {
      showError(err.message);
    }
  }

  async function autoPlanWeek() {
    var d = t();
    showStatus(d.msgAutoPlanStart);
    try {
      var res = await apiFetch('/api/studio/presets/auto-plan', {
        method: 'POST',
        body: JSON.stringify({ lang: state.lang }),
      });
      showStatus(d.msgAutoPlanDone(res.addedCount, res.skippedSlots));
      await loadPresets();
    } catch (err) {
      showError(err.message);
    }
  }

  async function loadShopping() {
    var qs = state.selectedListId ? ('?listId=' + encodeURIComponent(state.selectedListId)) : '';
    state.shoppingData = await apiFetch('/api/studio/shopping' + qs);
    if (state.shoppingData.activeList) {
      state.selectedListId = state.shoppingData.activeList.id;
      try { window.localStorage.setItem(LIST_KEY, state.selectedListId); } catch (e) {}
    }
    renderShopping();
  }

  async function generateShoppingFromPlan() {
    var d = t();
    showStatus(d.msgGenListStart);
    try {
      var res = await apiFetch('/api/studio/shopping/generate', {
        method: 'POST',
        body: JSON.stringify({ listName: d.defaultListName }),
      });
      var out = res.output || res;
      state.selectedListId = out.listId || '';
      if (state.selectedListId) {
        try { window.localStorage.setItem(LIST_KEY, state.selectedListId); } catch (e) {}
      }
      showStatus(d.msgGenListDone(out.listName || d.defaultListName, out.itemsCount || 0));
      await loadShopping();
    } catch (err) {
      showError(err.message);
    }
  }

  async function toggleShoppingItem(itemId, checked) {
    try {
      await apiFetch('/api/studio/shopping/toggle', {
        method: 'POST',
        body: JSON.stringify({ itemId: itemId, checked: Boolean(checked), listId: state.selectedListId }),
      });
      await loadShopping();
    } catch (err) {
      showError(err.message);
    }
  }

  async function loadBackup() {
    var d = t();
    state.backupData = await apiFetch('/api/studio/backup/export?lang=' + encodeURIComponent(state.lang));
    renderBackup();
    var b = state.backupData.backup;
    showStatus(d.msgExportReady(b.recipes.length, b.mealPlans.length));
  }

  async function importBackup() {
    var d = t();
    var raw = document.getElementById('backup-import-json').value.trim();
    var box = document.getElementById('import-result-box');
    var parsed;
    try {
      parsed = JSON.parse(raw);
    } catch (e) {
      showError(d.msgImportInvalidJson);
      return;
    }
    try {
      var res = await apiFetch('/api/studio/backup/import', {
        method: 'POST',
        body: JSON.stringify({ backup: parsed }),
      });
      var msg = d.msgImportResult(res.createdCount, res.skippedCount, res.failedCount);
      showStatus(msg);
      box.textContent = msg + ' ' + JSON.stringify(res.details || []);
      box.hidden = false;
      await loadBackup();
    } catch (err) {
      showError(err.message);
    }
  }

  async function loadHealth() {
    state.healthData = await apiFetch('/api/dopame/health');
    renderHealth();
  }

  async function restartBackend() {
    var d = t();
    var btn = document.getElementById('btn-restart-backend');
    btn.disabled = true;
    showStatus(d.msgRestarting);
    try {
      var res = await apiFetch('/api/dopame/restart', { method: 'POST', body: '{}' });
      state.healthData = res.health || res;
      renderHealth();
      showStatus(d.msgRestarted(state.healthData.pid, state.healthData.startupMs));
    } catch (err) {
      showError(err.message);
    } finally {
      btn.disabled = false;
    }
  }

  function setActiveTab(tab) {
    var valid = ['presets', 'shopping', 'backup', 'health'];
    if (valid.indexOf(tab) === -1) tab = 'presets';
    state.activeTab = tab;

    valid.forEach(function (name) {
      var btn = document.getElementById('tab-' + name);
      var panel = document.getElementById('panel-' + name);
      var isCurrent = name === tab;
      btn.classList.toggle('active', isCurrent);
      btn.setAttribute('aria-selected', isCurrent ? 'true' : 'false');
      panel.hidden = !isCurrent;
    });

    if (tab === 'presets') loadPresets().catch(function (e) { showError(e.message); });
    if (tab === 'shopping') loadShopping().catch(function (e) { showError(e.message); });
    if (tab === 'backup') loadBackup().catch(function (e) { showError(e.message); });
    if (tab === 'health') loadHealth().catch(function (e) { showError(e.message); });
  }

  function setLang(nextLang) {
    state.lang = nextLang === 'en' ? 'en' : 'zh';
    try { window.localStorage.setItem(LANG_KEY, state.lang); } catch (e) {}
    showStatus('');
    showError('');
    applyStaticTranslations();
    renderPresets();
    renderShopping();
    renderBackup();
    renderHealth();
    if (state.activeTab === 'backup') {
      loadBackup().catch(function () {});
    }
  }

  function init() {
    applyStaticTranslations();

    document.querySelectorAll('.tab-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        setActiveTab(btn.getAttribute('data-tab'));
      });
    });

    document.getElementById('btn-lang-toggle').addEventListener('click', function () {
      setLang(state.lang === 'zh' ? 'en' : 'zh');
    });

    window.addEventListener('storage', function (ev) {
      if (ev.key === LANG_KEY && (ev.newValue === 'zh' || ev.newValue === 'en') && ev.newValue !== state.lang) {
        setLang(ev.newValue);
      }
    });

    document.getElementById('btn-import-all-presets').addEventListener('click', function () {
      importPresets(undefined);
    });
    document.getElementById('btn-auto-plan-week').addEventListener('click', autoPlanWeek);

    document.getElementById('select-shopping-list').addEventListener('change', function (ev) {
      state.selectedListId = ev.target.value;
      try { window.localStorage.setItem(LIST_KEY, state.selectedListId); } catch (e) {}
      loadShopping().catch(function (e) { showError(e.message); });
    });
    document.getElementById('btn-generate-from-plan').addEventListener('click', generateShoppingFromPlan);
    document.getElementById('btn-copy-shopping-md').addEventListener('click', function () {
      var md = buildShoppingMarkdown();
      if (navigator.clipboard && navigator.clipboard.writeText) {
        navigator.clipboard.writeText(md).catch(function () {});
      }
      showStatus(t().msgCopiedMd);
    });
    document.getElementById('btn-download-shopping-md').addEventListener('click', function () {
      downloadText('mealie-shopping-list.md', buildShoppingMarkdown(), 'text/markdown;charset=utf-8');
    });

    document.getElementById('btn-export-backup').addEventListener('click', function () {
      loadBackup().catch(function (e) { showError(e.message); });
    });
    document.getElementById('btn-download-json').addEventListener('click', function () {
      var content = document.getElementById('backup-export-json').value;
      if (content) downloadText('mealie-backup-v1.json', content, 'application/json;charset=utf-8');
    });
    document.getElementById('btn-download-menu-md').addEventListener('click', function () {
      var content = document.getElementById('backup-export-md').value;
      if (content) downloadText('mealie-weekly-menu.md', content, 'text/markdown;charset=utf-8');
    });
    document.getElementById('btn-load-sample-import').addEventListener('click', function () {
      var d = t();
      var sample = {
        schema: 'dopame-mealie-backup/v1',
        exportedAt: new Date().toISOString(),
        recipes: [
          {
            name: d.sampleRecipeName,
            description: d.sampleRecipeDesc,
            ingredients: d.sampleIngs,
            instructions: d.sampleSteps,
          },
        ],
      };
      document.getElementById('backup-import-json').value = JSON.stringify(sample, null, 2);
    });
    document.getElementById('btn-import-backup').addEventListener('click', importBackup);

    document.getElementById('btn-refresh-health').addEventListener('click', function () {
      loadHealth().catch(function (e) { showError(e.message); });
    });
    document.getElementById('btn-restart-backend').addEventListener('click', restartBackend);

    var sw = document.getElementById('switch-auto-refresh');
    sw.addEventListener('click', function () {
      state.autoRefresh = !state.autoRefresh;
      sw.setAttribute('aria-checked', state.autoRefresh ? 'true' : 'false');
      if (state.autoTimer) {
        clearInterval(state.autoTimer);
        state.autoTimer = null;
      }
      if (state.autoRefresh) {
        state.autoTimer = setInterval(function () {
          if (state.activeTab === 'health') loadHealth().catch(function () {});
        }, 5000);
      }
    });

    var params = new URLSearchParams(window.location.search);
    var initTab = params.get('tab') || 'presets';
    setActiveTab(initTab);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();

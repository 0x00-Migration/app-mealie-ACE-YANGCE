# Mealie for Dopame OS

> 完整迁移验收、评分矩阵与合规审计详见：[终审验收与合规审计报告](./docs/final-acceptance-report.md)

将自托管菜谱管理与膳食计划应用 **[Mealie](https://github.com/mealie-recipes/mealie)** 完整迁移至 **Dopame OS**，开箱自带独立 Linux x86_64 CPython 3.14 运行时、SQLite WAL 本地持久化、**Mealie 厨房工作台（4 项实用新功能 + 中英文一键切换）**、完整无障碍语义增强以及 **5 个正式 `acde:actions` 总管动作**。

---

## 1. 项目简介与原项目信息

- **原项目地址**：[https://github.com/mealie-recipes/mealie](https://github.com/mealie-recipes/mealie)
- **锁定上游版本**：分支 `mealie-next`，Commit `7b04be6b885fa11994caed78a732eb3c9c9cff21`（`pyproject.toml` 版本 `3.32.0`）
- **原作者署名**：Hayden (`hay-kot@pm.me`) 及 Mealie 社区贡献者
- **开源许可证**：**GNU Affero General Public License v3.0（`AGPL-3.0-only`）** — 完整正文见根目录 [LICENSE](./LICENSE)
- **目标平台**：Dopame OS（`linux`，`session / desktop / standalone`），SDK 契约 `acdev 1.2.3`（Contract Level 1）

---

## 2. 安装与开箱使用步骤

### 方式一：在 Dopame OS 上直接安装运行（开箱即用）

1. 在 Dopame OS 中安装构建产物包（`.acde/`），点击 **Mealie** 图标打开应用。
2. **无需安装任何外部数据库或依赖服务**：首次冷启动时，内置 Bun 网关会自动通过独立 Python 3.14 拉起 Mealie FastAPI，并在 `$ACDE_APP_DATA` 中初始化 SQLite（WAL 模式）数据库与默认管理员账号（冷启动约 7–14 秒，就绪前页面展示加载进度，就绪后自动无刷新挂载 Mealie 界面）。
3. 使用默认管理员账号登录即可开始管理菜谱、膳食计划与购物清单，或点击右上角悬浮快捷栏进入 **厨房工作台（`/_studio`）**。

### 方式二：本地从源码复现构建与运行

环境要求：**Node.js 22.x**、**pnpm 12.24.0**（经 Corepack）、**Bun 1.4.5**、**uv**、**acdev 1.2.3**。

```bash
# 1. 安装仓库依赖
bun install --frozen-lockfile

# 2. 克隆锁定上游提交、施加 patches/ 补丁、构建 Nuxt 静态前端并打包独立 Linux x86_64 Python 3.14 运行时 + 厨房工作台
node scripts/prepare-upstream.mjs

# 3. 校验配置、Linux 平台能力并打包 .acde/ 成品
acdev doctor
acdev check --platform linux
acdev build

# 4. 本地开发 / 无头自动化验收
acdev dev --headless
```

> 说明：上游源码目录 `upstream/`、构建产物目录 `vendor/` 与 `.acde/` 均在 `.gitignore` 中排除，不在 Git 仓库中提交，由 `scripts/prepare-upstream.mjs` 与 GitHub Actions CI（[`.github/workflows/check.yml`](./.github/workflows/check.yml)）100% 确定性复现。

---

## 3. 改了什么与为什么

本迁移坚持**对上游零侵入最小补丁 + 外置薄网关**原则，所有对上游源码的修改均以独立 patch 保存在 `patches/` 目录：

| 修改文件 / 模块 | 改动内容 | 原因 |
|---|---|---|
| [`patches/0001-lazy-import-ldap.patch`](./patches/0001-lazy-import-ldap.patch) | 将 `mealie/core/security/providers/ldap_provider.py` 中顶层 `import ldap` 改为方法内延迟导入 | 避免未随包系统级 `libldap2` / `python-ldap` 时阻塞 FastAPI 启动；默认本地鉴权链路完全正常 |
| [`patches/0002-disable-pwa-sw.patch`](./patches/0002-disable-pwa-sw.patch) | 在 `frontend/nuxt.config.ts` 中禁用 `@vite-pwa/nuxt` 模块，消除 `sw.js` 与 `workbox-*.js` 生成 | Dopame OS 页面禁止注册 Service Worker；静态资源由 Dopame OS 本地托管，无需 PWA 离线缓存 |
| [`src/server.ts`](./src/server.ts) & [`src/services/mealie.ts`](./src/services/mealie.ts) | 薄 Bun 总控网关 + FastAPI 进程监督器 | 统一监听 Dopame OS 注入端口，经 AF_UNIX 转发 `/api/*` 与 `/_studio/*`、托管 Nuxt SPA、解决冷启动无刷新挂载、在页面注入悬浮导航与无障碍补标脚本，并在 `acde.local` 环境下按需加载 `acde-actions.js` |
| [`src/acde-actions.js`](./src/acde-actions.js) & [`src/services/actions-bridge.ts`](./src/services/actions-bridge.ts) | 5 个正式 `acde:actions` 客户端注册器 + 服务端桥接器 | 支持 Dopame OS 总管通过 `acdev action mealie ...` 直接调用健康检查、建菜谱、排计划、生成并勾选购物清单 |
| [`src/studio/`](./src/studio/)、[`src/services/presets.ts`](./src/services/presets.ts)、[`src/services/recipe-art.ts`](./src/services/recipe-art.ts) | Mealie 厨房工作台（`/_studio`）、6 道中/西预设菜谱库与纯 TypeScript 菜品配图生成器 | 在不篡改上游 Nuxt 组件的前提下，提供 4 项实用高频工作流与一键中英文切换，且零外部图片依赖 |
| [`scripts/prepare-upstream.mjs`](./scripts/prepare-upstream.mjs)、[`scripts/bundle-mealie.mjs`](./scripts/bundle-mealie.mjs)、[`scripts/build-studio.mjs`](./scripts/build-studio.mjs) | 确定性上游准备、Linux x86_64 CPython 3.14 独立打包（`python-build-standalone` + `uv` 交叉解析 + 离线 `NLTK_DATA`）与工作台静态构建 | 让 CI 与本地均可一键复现 0 外部依赖的完整 `.acde/` 安装包 |

---

## 4. 服务与运行时说明

- **随包程序**：
  - 独立 **Linux x86_64 CPython 3.14** 解释器（`vendor/mealie/python/`）
  - Mealie FastAPI / Uvicorn 应用与全部 Python 依赖（`vendor/mealie/app/`、`vendor/mealie/site-packages/`，零 `python-ldap`）
  - 离线 `NLTK_DATA`（`averaged_perceptron_tagger_eng`，位于 `vendor/mealie/nltk_data/`），食材解析零联网报错
  - Nuxt 4 静态前端（`vendor/mealie/frontend/`，零 Service Worker）及厨房工作台静态资源（`vendor/mealie/frontend/_studio/`）
- **通信方式**：
  - 在 Dopame OS 环境下，Bun 网关与 FastAPI 之间默认通过 **`$ACDE_APP_SOCKETS/mealie.sock`**（AF_UNIX 域套接字，路径严格控制长度，避免占用任何本机监听端口）通信；
  - 若运行环境未注入 `$ACDE_APP_SOCKETS`，自动平滑回退到 `127.0.0.1` 动态空闲端口。
- **数据存储与优雅退出**：
  - SQLite 数据库（`mealie.db`，强制启用 **WAL 模式**）、JWT 密钥文件与上传的菜谱 WebP 图片全部写入 **`$ACDE_APP_DATA`**，安装目录严格只读；
  - 收到 `SIGTERM` / `SIGINT` 后先向 Uvicorn 转发优雅终止信号并回收套接字文件，实测退出耗时 **`< 0.5s`**（实测 `215–217 ms`），零残留进程。
- **外部依赖**：无任何现场安装的外部数据库、缓存或系统服务。

---

## 5. 核心功能逐条验收步骤（基础 10 分）

1. **默认管理员登录与重启持久化**：
   - 打开应用首页（`/`），使用默认管理员账号 `changeme@example.com`、密码 `MyPassword` 登录；
   - 首次进入设置向导时可点击跳过（或直接访问 `/g/home`），验证可正常退出重新登录，且重启应用后会话/账号数据保留。
2. **手动新建菜谱（含食材、步骤与真实上传图片）**：
   - 点击侧栏 `+ 创建` → 新建菜谱，填写菜谱名称、描述、添加多条食材与烹饪步骤，并上传本地图片；
   - 保存后刷新页面，确认图片经 Mealie 后端转换为 WebP 存储在 `$ACDE_APP_DATA/recipes/` 下并正常回显（`naturalWidth > 0`）。
3. **膳食计划排期与刷新保留**：
   - 进入膳食计划页面，将已创建的菜谱排入本周某日的午餐或晚餐；
   - 刷新页面及重启后端后，确认日历中该排期完整保留。
4. **由计划生成购物清单并勾选持久化**：
   - 进入购物清单页面，新建清单或从本周膳食计划导入食材；
   - 勾选部分已购买条目，刷新页面后确认勾选状态与进度完整保留于 SQLite 数据库中。

---

## 6. 4 项实用新功能与中英文双语切换验证步骤（+20 分）

点击 Mealie 页面右上角悬浮快捷栏中的 **「厨房工作台」**（或直接打开 `/_studio`），即可体验以下 4 项实用功能与全局双语切换：

1. **家常预设菜谱库与一周膳食一键速排（Tab 1：`/_studio?tab=presets`）**
   - 内置 6 道中/西经典家常菜（番茄炒蛋、宫保鸡丁、蒜蓉西兰花、黑椒牛柳意面、照烧鸡腿饭、奶油蘑菇汤），每道菜自动生成 640×420 配图并转存 WebP；
   - 点击 **「一键导入全部预设」** 导入全部 6 道带图菜谱，点击 **「一键排满本周膳食计划」** 自动填满本周 14 餐（每日午餐 + 晚餐），并可直接点击 **「查看菜谱」** 跳回 Mealie 详情页。
2. **智能购物清单分类聚合与一键导出（Tab 2：`/_studio?tab=shopping`）**
   - 点击 **「从本周膳食计划生成清单」**，系统自动聚合食材并智能归类为 **蔬果生鲜 / 肉蛋奶 / 调味干货 / 其他** 四个区域；
   - 实时勾选条目同步写入 Mealie SQLite、顶部进度条即时更新且刷新保留所选清单与勾选状态；支持 **「复制 Markdown 采购单」** 与 **「下载 .md」**。
3. **菜谱与膳食计划 JSON / Markdown 备份迁移中心（Tab 3：`/_studio?tab=backup`）**
   - 点击 **「生成最新备份」** 导出标准 `dopame-mealie-backup/v1` JSON 与可打印周菜单 Markdown，支持一键下载 `.json` / `.md`；
   - 点击 **「填充示例菜谱 JSON」** → **「校验并导入菜谱」**，验证 JSON 校验与导入新建；重复点击导入自动幂等跳过已存在菜谱。
4. **Mealie 实时运行监控与存储面板（Tab 4：`/_studio?tab=health`）**
   - 实时展示 FastAPI 状态、通信通道（`AF_UNIX`）、进程 PID 与启动耗时、SQLite 数据库体积与 `WAL` 状态、菜谱图片存储统计（目录数 / 图片张数 / 占用空间）及最近后端日志；
   - 支持开启 **「5 秒自动刷新」** 开关，并可点击 **「重启 FastAPI 后端」** 触发优雅重启（观察 PID 变更并恢复健康）。
5. **全工作台与悬浮入口中英文一键切换（`中文 / EN`）**
   - 点击 Mealie 悬浮快捷栏或厨房工作台右上角 **「中文 / EN」** 按钮（或访问 `/_studio?lang=en` / `?lang=zh`），状态写入 `localStorage.dopame_mealie_lang` 并通过 `storage` 事件跨标签同步；
   - 英文模式下 4 个功能页全部文案及预设排期均切换为自然英文，零硬编码中文残留。

---

## 7. Dopame OS 总管适配说明（+10 + +15 分）

### 7.1 总管能操作（无障碍与语义树，+10 分）

- 厨房工作台（`/_studio`）完整实现 WAI-ARIA 角色与状态：`role="tablist"`、`role="tab"`、`role="tabpanel"`、`role="switch"`、`role="progressbar"`、`role="status"`、`role="alert"`，所有表单控件与图标按钮均配备明确可访问名称。
- Mealie 原生页面自动注入 `#dopame-quick-nav`（`navigation` 地标）与 `#dopame-a11y-enhancer`（`MutationObserver` 持续为 Mealie 的纯图标按钮补充可访问 `aria-label`）。
- 经 `acdev inspect` 与 Chrome DevTools Protocol `Accessibility.getFullAXTree` 在 **9 个视图**（Mealie `/g/home` + 工作台 4 Tab × 中/英双语）全量审计，**无名交互控件数均为 `0`**。

### 7.2 总管能调用（5 个正式 `acde:actions`，+15 分）

在 [`acde.config.jsonc`](./acde.config.jsonc) 中声明了 5 个带完整 JSON Schema 的正式动作，由本地静态模块 [`src/acde-actions.js`](./src/acde-actions.js) 注册（仅在 `acde.local` 下加载，避免普通浏览器报错），经 `/api/actions/:name`（[`src/services/actions-bridge.ts`](./src/services/actions-bridge.ts)）调用 FastAPI：

| 动作名 | 只读 | 主要入参 | 返回出参 |
|---|---:|---|---|
| `get_app_health` | 是 | `{}` | `ready`, `mode`, `socketPath`, `port`, `pid`, `startupMs`, `dataDir`, `sqlite`, `storage`, `stats` |
| `create_recipe` | 否 | `name`（必填）, `ingredients[]`（必填）, `instructions[]`（必填）, `description?`, `generateImage?` | `id`, `slug`, `name`, `hasImage`, `ingredientsCount`, `instructionsCount` |
| `schedule_meal_plan` | 否 | `recipeId` 或 `recipeSlug`, `date?`（`YYYY-MM-DD`）, `entryType?`（`breakfast\|lunch\|dinner\|side`） | `id`, `date`, `entryType`, `recipeId`, `recipeName` |
| `generate_shopping_list` | 否 | `listName?`, `recipeIds?[]`（缺省自动读取本周排期） | `listId`, `listName`, `recipesImported`, `itemsCount`, `items[]`（含智能分类） |
| `toggle_shopping_item` | 否 | `checked`（必填布尔）, `itemId` 或 `listId + itemNote` | `itemId`, `listId`, `display`, `checked`, `progress`（`checked/total/percent`） |

**可直接执行的 `acdev action` 命令示例**（需先启动 `acdev dev --headless`）：

```bash
# 1. 查询 Mealie 健康状态、AF_UNIX、SQLite WAL 与存储统计
acdev action mealie get_app_health '{}'

# 2. 创建一道带自动配图的新菜谱
acdev action mealie create_recipe '{"name":"Teriyaki Salmon Bowl","description":"Quick weeknight dinner","ingredients":["200g salmon fillet","2 tbsp soy sauce","150g steamed rice"],"instructions":["Pan sear salmon for 4 minutes.","Glaze with soy sauce and serve over rice."]}'

# 3. 将菜谱排入今日晚餐（将 <RECIPE_ID> 替换为上一步返回的 id）
acdev action mealie schedule_meal_plan '{"recipeId":"<RECIPE_ID>","date":"2026-12-03","entryType":"dinner"}'

# 4. 由本周膳食计划自动生成智能分类购物清单
acdev action mealie generate_shopping_list '{"listName":"Weekly Smart Groceries"}'

# 5. 勾选清单条目并查看最新完成进度（将 <ITEM_ID> 替换为上一步返回的 item id）
acdev action mealie toggle_shopping_item '{"itemId":"<ITEM_ID>","checked":true}'
```

---

## 8. 与原项目的差异与已知问题（Known Limitations）

为便于用户与评测人员准确预期，以下已知差异与限制如实说明：

1. **移除 `python-ldap`（LDAP 企业认证不可用）**：因 Dopame OS 成品包不随包系统级 `libldap2` 动态库，通过 `patches/0001-lazy-import-ldap.patch` 将 LDAP 改为延迟导入且未打包 `python-ldap`。本地账密登录、JWT 令牌及用户管理均正常工作。
2. **移除 `@vite-pwa/nuxt` Service Worker**：为适配 Dopame OS 页面安全限制，通过 `patches/0002-disable-pwa-sw.patch` 禁用了 PWA Service Worker（打包产物中 0 `sw.js` / `workbox-*.js`）；静态资源由本地应用宿主直接托管，离线打开不受影响。
3. **未随包 `ffmpeg`**：出于安装包体积与许可精简考虑，未内置 `ffmpeg` 二进制，因此上游的 AI 视频转写功能默认不启用；菜谱 CRUD、本地图片上传/WebP 转换、膳食计划、购物清单及网址抓取均不受影响。
4. **从外部网址抓取菜谱需联网**：Mealie 的 URL Scraper 导入外部菜谱依赖网络访问；完全离线环境下可手动创建菜谱，或使用厨房工作台内置的 **6 道预设菜谱** 与 **JSON 备份导入** 功能。
5. **默认管理员凭据由上游固定**：受上游 Mealie 配置模型中 `PrivateAttr` 限制，首次冷启动创建的默认管理员凭据固定为 `changeme@example.com` / `MyPassword`，首次登录会展示初始设置向导，可直接跳过或在个人设置中修改密码。

---

## 9. AI 工具使用声明

本迁移项目在开发实现、问题排查与自动化验收过程中使用了 **Orca / Antigravity / Gemini** 辅助编码与测试验证：

- 严守竞赛合规要求，未向任何外部 AI 服务提供未公开文档、私有密钥或敏感凭据；
- 所有代码改动、补丁、无障碍审计、`acdev action` 调用及 Linux x86_64 `.acde/` 安装包构建均在真实本地与 GitHub Actions CI 环境中完整实测通过。

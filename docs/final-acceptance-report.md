# Mealie for Dopame OS — 终审验收与合规审计报告

- **项目仓库**：[0x00-Migration/app-mealie-ACE-YANGCE](https://github.com/0x00-Migration/app-mealie-ACE-YANGCE)
- **上游来源**：[mealie-recipes/mealie](https://github.com/mealie-recipes/mealie)（`mealie-next`，Commit `7b04be6b885fa11994caed78a732eb3c9c9cff21`，`v3.32.0`）
- **许可证**：`AGPL-3.0-only`（完整正文保留于根目录 [`LICENSE`](../LICENSE)，保留原作者 `Hayden <hay-kot@pm.me>` 署名）
- **自评总分**：**55 / 55（优秀）**

---

## 1. 评分对照矩阵（55 / 55）

| 评分项 | 满分 | 自评 | 核心验收证据 |
|---|---:|---:|---|
| **基础迁移：开箱可用与 4 项核心功能** | 10 | **10** | 独立 Linux x86_64 CPython 3.14 + FastAPI + Nuxt 4 静态前端 + 离线 `NLTK_DATA`，AF_UNIX `mealie.sock` + SQLite WAL 写入 `$ACDE_APP_DATA`；管理员登录/重启持久化、手动建菜谱+真实 WebP 图片上传、本周膳食计划、购物清单生成与勾选持久化 4 项核心流程经两轮无头 Chrome 全真回归通过，273 次 API 调用 0 报错 |
| **加分项 A：总管能操作（无障碍与语义树）** | +10 | **+10** | `/_studio` 全量 WAI-ARIA 语义（`tablist`/`tab`/`tabpanel`/`switch`/`progressbar`/`status`/`alert`）+ Mealie 原生页面 `#dopame-quick-nav` 地标与 `#dopame-a11y-enhancer` 补标；`acdev inspect` 输出清晰语义树与 refs；CDP `Accessibility.getFullAXTree` 实测 **9 个视图全部 0 无名交互控件** |
| **加分项 B：总管能调用（`acde:actions`）** | +15 | **+15** | `acde.config.jsonc` 声明 5 个完整 JSON Schema 动作（`get_app_health`、`create_recipe`、`schedule_meal_plan`、`generate_shopping_list`、`toggle_shopping_item`）；本地静态 ESM `src/acde-actions.js` + `/api/actions/:name` 桥接支持 `call.signal` 与 `call.progress`；5 个正向 + 2 个负向 `INVALID_ARGUMENT` 校验均经 `acdev action mealie ...` 实测通过 |
| **加分项 C：实用新功能与中英文双语切换** | +20 | **+20** | Mealie 厨房工作台（`/_studio`）提供 4 项实用高频新功能：（1）6 道带自动生成配图预设菜谱 + 14 餐一周速排；（2）4 分类智能购物清单 + 实时进度条 + Markdown 导出；（3）`dopame-mealie-backup/v1` JSON/Markdown 备份与幂等校验导入；（4）实时运行监控（AF_UNIX/WAL/图片占用/日志/优雅重启）；全工作台与悬浮栏支持一键 `中文 / EN` 切换且英文模式 **0 中文泄露** |
| **总计** | **55** | **55** | **四项「优秀」门槛全绿达标** |

---

## 2. 「优秀」四门槛终审复核

| 优秀门槛 | 验收标准 | 实测结果 | 状态 |
|---|---|---|---|
| **门槛 1：核心与新功能全真闭环** | 零 mock、全新空 `$ACDE_APP_DATA` 冷启动通过全部 4 项核心流程 + 4 项新功能 + 重启持久化 | 全新 `$ACDE_APP_DATA` 下完成冷启动（SQLite WAL 自动初始化）、4 项核心流程、4 项工作台新功能、优雅重启（PID 切换恢复正常）与刷新持久化，0 console error / 0 uncaught exception / 0 HTTP 5xx | **PASS** |
| **门槛 2：Dopame OS 契约与平台零告警** | `acdev doctor` 0 error、`acdev check --platform linux` 0 error / 0 warning、无 SW、无外置服务、AF_UNIX 通信、优雅退出 `< 0.5s` | `acdev doctor` 0 error；`acdev check --platform linux` 0 error / 0 warning；AF_UNIX `mealie.sock` 实测联通；`acdev stop` / `SIGTERM` 退出 `215–217 ms`，0 残留进程；产物 0 Service Worker、0 `python-ldap` | **PASS** |
| **门槛 3：总管可操作 + 可调用双实测** | `acdev inspect` + 完整 AXTree 0 无名控件 + 全部 `acde:actions` 实测含负向参数校验 | 9 视图 AXTree 全部 **0 无名交互控件**；5 个 `acde action mealie ...` 全绿返回 `ok: true`；2 个非法参数负向测试均返回结构化 `INVALID_ARGUMENT`（exit 1）；`acdev console --level errors` 0 条 | **PASS** |
| **门槛 4：开源合规、仓库洁净与 CI 绿灯** | AGPL-3.0 完整保留、0 密钥/本机路径/大文件误提交、`README.md` 如实披露局限、GitHub Actions Linux CI 绿灯产出可运行 `.acde/` | `LICENSE` 661 行完整 AGPL-3.0；全仓与提交历史扫描 0 密钥、0 Token、0 本机绝对路径、0 `upstream/`/`vendor/`/`.acde/` 误提交；GitHub Actions `check.yml` 绿灯构建完整 Linux x86_64 `.acde/` 成品包 | **PASS** |

---

## 3. 合规、安全与产物架构审计明细

1. **AGPL-3.0-only 与原作者署名**：根目录 [`LICENSE`](../LICENSE) 完整保留 661 行 `GNU AFFERO GENERAL PUBLIC LICENSE Version 3, 19 November 2007` 正文；[`README.md`](../README.md) 与本报告均明确标注上游仓库、锁定提交与原作者署名。
2. **密钥、隐私与仓库洁净度扫描**：
   - `git ls-files`：0 个 `upstream/`、`vendor/`、`.venv/`、`.acde/`、`.db` / `.sqlite` 文件误入 Git；
   - 全量 tracked 文件与完整 `git log -p` 历史扫描：0 个 API Key / Token / 私钥、0 个本机绝对路径泄露；
   - `docs/` 目录不在 `acde.config.jsonc` 的 `public` 或 `backend.files` 列表中，不会增加 `.acde/` 成品包体积。
3. **禁用特性与运行时纯净度审计**：
   - `vendor/mealie/frontend/`（及最终 `.acde/web/`）：**0 个 Service Worker 文件**（无 `sw.js`、无 `workbox-*.js`）；
   - `vendor/mealie/site-packages/`（及最终 `.acde/backend/vendor/mealie/site-packages/`）：**0 个 `python-ldap` 文件**；
   - 离线 `NLTK_DATA`（`averaged_perceptron_tagger_eng`）随包完整提供，零联网下载依赖。

---

## 4. `acde:actions` 与无障碍 AXTree 实测汇总

### 4.1 全新冷启动 `acdev action` 实测（`acdev dev --headless`）

| 动作 / 场景 | 退出码 | 实测关键返回 |
|---|---:|---|
| `get_app_health` | `0` | `ready: true`, `mode: "af_unix"`, `sqlite.walMode: true` |
| `create_recipe` | `0` | `slug: "final-audit-teriyaki-salmon"`, `hasImage: true`, `ingredientsCount: 3`, `instructionsCount: 2` |
| `schedule_meal_plan` | `0` | `id: 1`, `date: "2026-12-03"`, `entryType: "dinner"` |
| `generate_shopping_list` | `0` | `recipesImported: 1`, `itemsCount: 3`（`salmon fillet` 自动归类 `protein`，`soy sauce` / `steamed rice` 归类 `pantry`） |
| `toggle_shopping_item` | `0` | `checked: true`, `progress: { checked: 1, total: 3, percent: 33 }` |
| 负向：`create_recipe` 空字段 | `1` | `{ error: { code: "INVALID_ARGUMENT", ... } }` |
| 负向：`schedule_meal_plan` 非法日期 | `1` | `{ error: { code: "INVALID_ARGUMENT", ... } }` |
| `acdev console --level errors` | `0` | `acdev: no console entries`（0 报错） |

### 4.2 CDP `Accessibility.getFullAXTree` 9 视图审计

| 审计视图 | 交互控件总数 | 无名交互控件 | 结论 |
|---|---:|---:|---|
| `mealie-home-zh`（`/g/home`） | 23 | 0 | PASS |
| `studio-presets-zh` | 8 | 0 | PASS |
| `studio-shopping-zh` | 41 | 0 | PASS |
| `studio-backup-zh` | 14 | 0 | PASS |
| `studio-health-zh` | 9 | 0 | PASS |
| `studio-presets-en` | 14 | 0 | PASS |
| `studio-shopping-en` | 41 | 0 | PASS |
| `studio-backup-en` | 14 | 0 | PASS |
| `studio-health-en` | 9 | 0 | PASS |

---

## 5. 代表性验收截图

### 5.1 核心功能：手动新建带图菜谱与 WebP 持久化回显
![核心功能：新建带图菜谱](./images/01-core-recipe-webp.png)

### 5.2 新功能 1：6 道家常预设菜谱库与 14 餐一周速排
![新功能 1：预设菜谱库与一周速排](./images/02-studio-presets-mealplan.png)

### 5.3 新功能 2：4 分类智能购物清单、实时进度同步与 Markdown 导出
![新功能 2：智能购物清单](./images/03-studio-smart-shopping.png)

### 5.4 双语切换：英文模式（`中文 / EN`，零硬编码中文泄露）
![英文模式厨房工作台](./images/04-studio-bilingual-en.png)

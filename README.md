# Edge TTS 语音预设

在 DSH Web 界面的左侧菜单新增常驻入口「Edge TTS」，用于管理个人的 Edge 朗读语音预设、试听并下载 mp3；同时向模型提供两个工具，在对话中按预设把文字合成为语音文件。

- 语音由微软 Edge 浏览器「大声朗读」的在线服务（Read Aloud）合成，文本会发送至微软。
- 免费、无需注册，也不是微软官方 API，没有官方配额与 SLA。
- 仅供个人使用，不涉及商业授权、账号、订阅或区域配置。
- 纯 TypeScript 实现，运行时只使用 Node 内置模块，不需要 Python、pip 或任何外部命令行工具。

## 安装

先将仓库克隆到本地：

```sh
git clone https://github.com/Yumerain/edge-tts-presets.git
```

1. 在 DSH 左侧进入 **插件** 页面，点击 **添加插件**。
2. 填入刚克隆目录的**绝对路径**（例如 `/home/you/edge-tts-presets`，Windows 如 `C:\Users\you\edge-tts-presets`），按提示安装并启用。
3. 刷新页面后，左侧菜单会出现 **Edge TTS**。

仓库已包含构建产物 `dist/`，克隆后直接安装无需额外构建。修改源码后，安装开发依赖（仅 TypeScript 编译器与 Node 类型）并重新构建：

```sh
npm install
npm run build
```

## 页面

打开左侧菜单 **Edge TTS**：

- 左侧是预设列表：显示名称、音色、参数摘要和更新时间；点击即套用到编辑区。空列表时显示创建引导。
- 右侧是参数区：
  - 可搜索的音色下拉，按语言分组，显示 FriendlyName 与 ShortName。首次加载拉取微软音色列表并缓存 24 小时，可点「刷新音色」；拉取失败时回退到内置常用音色（晓晓、云希、云健、晓伊、Aria、Guy 等）。
  - 音色按「语言」与「国家/地区」两个下拉筛选，由 Host 按筛选结果加载；默认只加载 `zh-CN`（或与 DSH 界面语言、浏览器环境语言一致的地区），可随时切换为某个语言/地区或「全部语言/全部地区」。
  - 语速、音量各为 -50% ~ +50%，音调为 -50Hz ~ +50Hz；滑块与数值输入双向同步，并显示参数摘要行。
  - 多行试听文本，显示字符数，单次上限 5000 字符。
- 「试听」调用 Host 合成并返回 mp3，在页面内用 `<audio>` 播放一次；可停止、重播、下载。合成期间显示加载态并禁止重复点击，可点「取消」中断连接并清理临时文件。
- 预设支持新建、命名保存、编辑、复制、删除（二次确认）、导入/导出 JSON。预设名称唯一；重名时提示覆盖或改名。
- 顶部显示引擎状态（就绪/不可用）、协议版本 v2、最近一次错误摘要，以及「自检」按钮（用极短文本合成一次并校验音频非空）。
- 页面注明：语音由微软 Edge 在线朗读服务合成，文本会发送至微软；仅供个人使用。
- 窄屏时预设列表与编辑区上下堆叠。

## 给模型的工具

- `edge_tts_list_presets`：列出所有预设（id、name、voice、rate、volume、pitch、note、updatedAt）。
- `edge_tts_synthesize`：按预设合成语音文件，返回 `{ path, bytes, chars, voice, rate, volume, pitch, preset? }`。
  - `preset` 可以是预设名称或 id；显式传入的 `voice`/`rate`/`volume`/`pitch` 覆盖预设值；都不传时使用默认参数（晓晓、+0%/+0%/+0Hz）。
  - `text` 必填，最长 5000 字符；长文本自动按 UTF-8 字节长度分块后拼接为单个 mp3。
  - `outputPath` 可指定工作区相对路径或绝对路径；省略时写入插件数据目录并返回绝对路径。

示例：「用我的『晚间播报』预设把这段文字合成音频」→ 模型调用 `edge_tts_synthesize({ preset: '晚间播报', text: '……' })`，得到可播放的 mp3 路径。

## 数据与持久化

- 预设保存在 `$DSH_HOME/storages/edge-tts/presets.json`（默认 `~/.dsh/storages/edge-tts/presets.json`），同一 profile 内唯一，跨会话、跨重启保留。
- 生成的音频写入同目录的 `audio/` 子目录，文件名含预设名与时间戳（`edge-tts-<预设名>-<时间>-<随机>.mp3`），不会覆盖旧文件；超过 24 小时且超出保留数量的文件会在后续合成时清理。
- 音色列表缓存在 `voices.json`（24 小时）。
- 插件不读取或保存任何用户凭证；配置中只有 Edge Read Aloud 固定的 `TrustedClientToken` 常量（写在代码里）。

## 合成引擎

- 实现方式为 **a) 内置自行实现**（不依赖 msedge-tts）：Host 侧使用 Node 内置模块自行完成 HTTPS 握手、WebSocket 帧收发和 Edge Read Aloud 协议。
- 流程：连接 `wss://speech.platform.bing.com/consumer/speech/synthesize/readaloud/edge/v1` → 发送 `speech.config` → 逐块发送 SSML → 接收二进制音频帧 → 拼接为 mp3 → 关闭连接。合成按需发起，不保留后台进程或连接。
- 令牌为 `Sec-MS-GEC` v2：`CS64(16 位十六进制) + "-" + SHA-256(64 位十六进制)`，输入为 Edge 版权行拼接 300 秒窗口 ticks 与 TrustedClientToken。CS64 是非标准校验算法，常量与运算顺序照抄上游 `msedge-tts@2.1.1` 的 `SecMsGec.js`（源自 rany2/edge-tts PR #492），未用标准 SHA-256 自行推导。
- 握手使用 Edge 143 桌面版 UA 与固定 `Origin: chrome-extension://jdiccldimpdaibmpdkjnbmckianbfold`。
- 403 时用响应头 `Date` 校准时钟并重试一次，仍失败返回可读错误。时钟偏差超过 5 分钟会触发 403。
- 网络连接被重置时自动重试一次；超时与取消不重试。
- 超时：连接 15 秒、合成无活动 30 秒。网络失败、握手失败、无音频、超时都会返回明确提示。
- 同一时刻只允许一个试听/合成请求（第二个请求返回「正在合成中」）。

## 已知限制

- 依赖微软 Edge 在线服务；该服务不是官方 API，可能改变协议或不可用，插件不提供 SLA。
- 不做流式边合成边播、不做字幕/时间对齐、不做多用户或团队共享、不接入其他云端语音服务。
- 试听音频保存在本机插件数据目录，可在页面下载后自行管理；旧文件会被自动清理。

## 停用插件

停用或卸载后，左侧入口、页面 API 和两个模型工具都会消失；已保存的预设与音频文件仍保留在 `$DSH_HOME/storages/edge-tts/`，重新启用后可继续使用。


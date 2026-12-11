# REA 逆向分析上手手册（植物大战僵尸项目）

> 目标：用 REA（Reverse Engineer Anything）静态看懂《植物大战僵尸》的内部结构——阳光、僵尸、关卡数据在 exe 里怎么存、怎么算。
> 性质：学习 / 研究用途，只读分析，不修改游戏文件，不绕过正版验证。
> 更新日期：2026-10-24

---

## 一、当前进度

| 步骤 | 状态 | 说明 |
|---|---|---|
| 拉取 REA 仓库 | ✅ 完成 | `D:\骆驼项目库\骆驼11  破解植物大战僵尸\rea`（main 分支） |
| Node 环境检查 | ✅ 通过 | Node v22.23.2（满足 REA 要求的 ^22.19.0）；npm 10.9.8（低于建议的 11.16+，但实测 npx 运行正常） |
| REA CLI 可用 | ✅ 通过 | `npx -y rea-agents@latest` 可运行，版本 **6.7.0** |
| 静态资源分析演示 | ✅ 通过 | 用 `C:\Windows\System32\notepad.exe` 跑通 `inspect-pe-resources`，不需要 Ghidra |
| Ghidra + JDK 工具链 | ⏳ 待装 | 代码层分析（反编译、找函数、找阳光逻辑）的前置 |
| 拿到 PvZ 文件 | ⛔ 阻塞 | 本机未搜到《植物大战僵尸》安装，需要你提供 exe 路径 |

---

## 二、REA 是什么

一句话：REA 是让你用 AI「读」程序内部结构的工具，就像把一个黑盒子打开，看看里面装了啥。

- **它不是** PvZ 破解器、不会秒变无限阳光、不会绕过正版验证、装上它游戏本身一点变化都没有。
- **它能做**：读 PE 资源结构、列函数清单、反编译出伪代码、按字节特征搜索、看函数调用关系。
- **为什么用 REA**：普通方法要手动装 Ghidra 点来点去，REA 把分析变成一条命令，AI 能直接调用并返回带证据的结果。

支持的分析对象（与本项目相关）：Windows PE 可执行文件（Ghidra 桥）、.NET 程序集（纯静态）、SQLite 存档等。

---

## 三、命令速查

### 3.1 已可用（无需额外工具）

```powershell
# 查看 REA 是否就绪
npx -y rea-agents@latest doctor --json

# 静态读取 PE 资源结构（图标、版本、清单），不需要 Ghidra
npx -y rea-agents@latest inspect-pe-resources "目标.exe" --json

# 看 CLI 全部命令
npx -y rea-agents@latest --help
```

### 3.2 需要 Ghidra 之后可用（代码层）

```powershell
# 整体概览：段、函数数、字符串数、导入导出
npx -y rea-agents@latest analyze "目标.exe" --provider ghidra --json

# 列函数清单
npx -y rea-agents@latest search "目标.exe" . --kind procedures --mode regex --provider ghidra --json

# 反编译某个函数为伪代码（地址或文件偏移）
npx -y rea-agents@latest decompile "目标.exe" 0x1001234 --provider ghidra --json
npx -y rea-agents@latest decompile "目标.exe" --file-offset=0x1234 --provider ghidra --json

# 文件偏移 <-> 加载地址换算
npx -y rea-agents@latest address-to-file-offset "目标.exe" 0x1001234 --provider ghidra --json

# 字节特征搜索（可带通配符）
npx -y rea-agents@latest search-bytes "目标.exe" "48 8B ?? ?? 89" --provider ghidra

# 字符串搜索
npx -y rea-agents@latest search "目标.exe" "阳光" --kind strings --provider ghidra --json
```

> 提示：Windows 上 Ghidra 首次冷分析可能很慢（文档实测首查 400 秒级别，同会话二次查询毫秒级），第一次跑要有耐心。

---

## 四、notepad.exe 演示解读（第一次真实分析）

对 `C:\Windows\System32\notepad.exe`（364,544 字节）跑 `inspect-pe-resources`，REA 返回：

- **格式识别**：PE32+（64 位），x86_64 架构，SHA-256 已校验（`6188586345...`）。
- **资源目录**：1 个根目录 + 30 个子目录，共 69 个目录条目，31 个资源条目。
- **资源类型**：EDPENLIGHTENEDAPPINFO / EDPPERMISSIVEAPPINFO（Windows 信息保护配置）、MUI（多语言资源）、RT_GROUP_ICON（图标组）、RT_ICON、RT_VERSION（版本信息）、RT_MANIFEST（清单）等。
- **图标组**：4 组共 22 个图标尺寸，从 16×16 到 48×48，覆盖 4 位色、8 位色、32 位色（含 256px 大图标），每个图标都带文件偏移、长度和 SHA-256 证据。
- **语言**：全部为 1033（美式英语）。

这告诉你：**PE 资源层是「壳」——图标、版本、清单、菜单这类，REA 不需要重型工具就能读**。但游戏逻辑（阳光怎么涨、僵尸怎么刷）在**代码区**，那是下一步 Ghidra 的事。

---

## 五、对 PvZ 的分析路线图

拿到 `PlantsVsZombies.exe`（经典版是原生 Win32 PE）后，按这个顺序走：

1. **资源层摸底**：`inspect-pe-resources` → 版本、图标、DLC/关卡资源标记。
2. **导入导出表**：`analyze` → 看它依赖哪些系统 DLL（判断图形/音频/存档引擎）。
3. **字符串表**：搜 `阳光 / Sun / Zombie / Level / Wave` 等关键词，锁定数值与关卡相关的常量字符串。
4. **函数清单**：`search --kind procedures` → 找与 Sun、Zombie 命名相关的函数。
5. **反编译**：对锁定地址 `decompile` → 读出阳光增减、僵尸生成的具体逻辑。
6. **存档**：若 `userdata/*.dat` 是 SQLite，用 `inspect-sqlite-database` 读进度结构。

每一步都保留证据链（SHA-256、文件偏移、函数地址），可复现。

---

## 六、合规边界（重要）

- ✅ 可以做：学习逆向思路、静态读结构、自用单机 mod、写训练辅助 AI、分析存档格式。
- ❌ 不做：绕过正版/DLC 验证、上传破解补丁、联机作弊、传播盗版游戏本体。
- 📌 改游戏前确认：只在自己机器上玩，不发行补丁；游戏本体请走正版渠道（Steam / EA）。

---

## 七、待办

- [ ] 安装 Ghidra 12.1.4 + JDK 21，配置环境变量，`rea doctor` 验证
- [ ] 用 notepad.exe 演示反编译，跑通代码层链路
- [ ] 提供 PvZ exe 路径（或正版安装游戏），执行第四节路线图
---

## 九、结转说明（2026-10-30）

本项目的最终交付物已经落地：**一个可玩的普通版《植物大战僵尸》**，就在本目录下。

- 入口：双击 `启动游戏.bat`（或 `node tools/serve.mjs`）
- 说明文档：`README.md`
- 逻辑测试：`node tools/smoke-test.mjs`

本手册里的 REA 逆向工具链**不是**游戏的一部分，纯属前期的调研参考；
如果你只想要游戏，`rea/` 整个目录可以直接删掉，不影响运行。
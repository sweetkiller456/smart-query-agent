# 🧠 智能数据查询 Agent

> 基于 LangChain.js + DeepSeek API 的自然语言数据库查询 Web 应用
> 用中文提问，Agent 自动推理、调用工具、返回结构化结果

[![Node.js](https://img.shields.io/badge/Node.js-18%2B-green)](https://nodejs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.3-blue)](https://www.typescriptlang.org/)
[![LangChain](https://img.shields.io/badge/LangChain-0.3-orange)](https://js.langchain.com/)
[![DeepSeek](https://img.shields.io/badge/DeepSeek-API-purple)](https://platform.deepseek.com/)

---

## ✨ 功能特性

- 🗣️ **自然语言查询**：用中文提问，自动转化为 SQL 并执行
- 🧠 **思考过程可视化**：实时展示 Agent 的推理步骤（工具调用链路）
- ⚡ **Token 级流式响应**：打字机效果，逐字输出
- 🔍 **RAG 知识库**：内置业务术语解释和常用查询模式
- 💬 **上下文对话**：支持多轮连续对话，记住上下文
- 🌙 **深色模式**：支持浅色/深色主题切换
- 🔒 **安全查询**：仅允许 SELECT，只读连接，行数限制

## 🛠️ 技术栈

| 层级 | 技术 |
|------|------|
| 前端 | React 18 + TypeScript + TDesign + Tailwind CSS |
| 后端 | Express + LangChain.js |
| AI   | DeepSeek API（OpenAI 兼容模式）|
| 数据库 | SQLite（better-sqlite3）|
| 部署 | PM2 |

## 🚀 快速开始

### 环境要求

- Node.js 18+
- npm 8+
- DeepSeek API Key（[获取地址](https://platform.deepseek.com/)）

### 1. 克隆项目

```bash
git clone https://github.com/your-username/smart-query-agent.git
cd smart-query-agent
```

### 2. 安装依赖

```bash
npm install
```

### 3. 配置环境变量

```bash
cp .env.example .env
```

编辑 `.env`，填入你的 DeepSeek API Key：

```env
DEEPSEEK_API_KEY=your-deepseek-api-key
DEEPSEEK_BASE_URL=https://api.deepseek.com
DEEPSEEK_MODEL=deepseek-chat
PORT=3001
```

### 4. 启动开发服务器

```bash
npm run dev
```

访问 http://localhost:5173

## 📦 生产部署（PM2）

```bash
# 安装 PM2
npm install -g pm2

# Unix/Linux/macOS
pm2 start ecosystem.config.js

# Windows（参考 ecosystem.config.example.cjs 创建本地配置）
pm2 start ecosystem.config.cjs

# 查看状态
pm2 status

# 查看日志
pm2 logs smart-query-agent
```

## 📁 项目结构

```
smart-query-agent/
├── server/                    # 后端
│   ├── index.ts               # Express 服务器 + SSE 流式接口
│   ├── agent.ts               # LangChain Agent（核心逻辑）
│   ├── tools.ts               # Agent 工具（探索 Schema / 执行 SQL / 知识库）
│   ├── businessDb.ts          # 业务数据库初始化（演示数据）
│   └── db.ts                  # 聊天历史数据库
├── src/                       # 前端
│   ├── App.tsx                # 主应用
│   ├── components/            # UI 组件（消息气泡、思考步骤等）
│   ├── hooks/                 # React Hooks（useChat）
│   ├── pages/                 # 页面
│   └── types.ts               # 类型定义
├── .env.example               # 环境变量模板
├── ecosystem.config.js        # PM2 配置（Unix）
├── ecosystem.config.example.cjs  # PM2 配置模板（Windows）
└── package.json
```

## 🔧 Agent 工具

| 工具 | 用途 |
|------|------|
| `explore_schema` | 探索数据库表结构和字段信息 |
| `execute_sql` | 执行安全的 SELECT 查询（白名单校验）|
| `search_knowledge` | 搜索业务知识库（关键词匹配）|

## 🗄️ 演示数据库

内置一个公司运营 SQLite 数据库，包含：

- 8 个部门（departments）
- 30 名员工（employees）
- 17 个产品（products）
- 10 个客户（customers）
- 15 个订单（orders）

**示例提问：**
- 「查询销售部门有多少人」
- 「本月销售额最高的产品是什么？」
- 「列出所有在职员工及其部门」

## 🔐 安全机制

- **SQL 白名单**：仅允许 `SELECT` 语句，拒绝 `INSERT/UPDATE/DELETE/DROP`
- **只读连接**：数据库以只读模式打开
- **行数限制**：查询结果最多返回 100 行，防止过载
- **环境变量**：API Key 通过 `.env` 管理，不存入代码

## 📄 License

MIT

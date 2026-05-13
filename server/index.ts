import express from 'express';
import { v4 as uuidv4 } from 'uuid';
import dotenv from 'dotenv';
import path from 'path';
import { fileURLToPath } from 'url';
import * as db from './db.js';
import * as businessDb from './businessDb.js';
import { createQueryAgent, runAgentQuery, clearSessionHistory } from './agent.js';
import type { RunnableWithMessageHistory } from '@langchain/core/runnables';
import type { BaseMessage } from '@langchain/core/messages';

// 加载环境变量
dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const app = express();
const PORT = process.env.PORT || 3000;

// Middleware
app.use(express.json());

// 初始化业务数据库
businessDb.initBusinessDatabase();

// LangChain Agent 实例（延迟初始化）
let agentInstance: RunnableWithMessageHistory<Record<string, any>, BaseMessage> | null = null;

async function getAgent() {
  if (!agentInstance) {
    const apiKey = process.env.DEEPSEEK_API_KEY;
    const baseURL = process.env.DEEPSEEK_BASE_URL || 'https://api.deepseek.com';
    const modelName = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

    if (!apiKey) {
      throw new Error('未配置 DEEPSEEK_API_KEY 环境变量');
    }

    console.log(`[Agent] 初始化 LangChain Agent (model: ${modelName})`);
    agentInstance = await createQueryAgent(apiKey, baseURL, modelName);
    console.log('[Agent] LangChain Agent 初始化完成');
  }
  return agentInstance;
}

// ============= 健康检查 =============
app.get('/api/health', (req, res) => {
  res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============= 模型配置 API =============
app.get('/api/models', (req, res) => {
  const modelName = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
  res.json({
    models: [
      { modelId: modelName, name: 'DeepSeek Chat' },
    ],
    defaultModel: modelName,
  });
});

// ============= 会话 API =============
app.get('/api/sessions', (req, res) => {
  try {
    const sessions = db.getAllSessions();
    const sessionsWithMessages = sessions.map(session => {
      const messages = db.getMessagesBySession(session.id);
      return { ...session, messageCount: messages.length };
    });
    res.json({ sessions: sessionsWithMessages });
  } catch (error: any) {
    console.error('[Sessions] Error:', error);
    res.status(500).json({ error: error?.message || '获取会话失败' });
  }
});

app.get('/api/sessions/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const session = db.getSession(sessionId);
    if (!session) {
      return res.status(404).json({ error: '会话不存在' });
    }
    const messages = db.getMessagesBySession(sessionId);
    const parsedMessages = messages.map(msg => ({
      ...msg,
      tool_calls: msg.tool_calls ? JSON.parse(msg.tool_calls) : null,
      thinking_steps: msg.thinking_steps ? JSON.parse(msg.thinking_steps) : null,
    }));
    res.json({ session, messages: parsedMessages });
  } catch (error: any) {
    console.error('[Session] Error:', error);
    res.status(500).json({ error: error?.message || '获取会话失败' });
  }
});

app.post('/api/sessions', (req, res) => {
  try {
    const modelName = process.env.DEEPSEEK_MODEL || 'deepseek-chat';
    const { model = modelName, title = '新对话' } = req.body;
    const now = new Date().toISOString();
    const session = db.createSession({
      id: uuidv4(),
      title,
      model,
      created_at: now,
    });
    res.json({ session });
  } catch (error: any) {
    console.error('[Create Session] Error:', error);
    res.status(500).json({ error: error?.message || '创建会话失败' });
  }
});

app.patch('/api/sessions/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const { title, model } = req.body;
    const success = db.updateSession(sessionId, { title, model });
    if (!success) {
      return res.status(404).json({ error: '会话不存在' });
    }
    res.json({ success: true });
  } catch (error: any) {
    console.error('[Update Session] Error:', error);
    res.status(500).json({ error: error?.message || '更新会话失败' });
  }
});

app.delete('/api/sessions/:sessionId', (req, res) => {
  try {
    const { sessionId } = req.params;
    const success = db.deleteSession(sessionId);
    if (!success) {
      return res.status(404).json({ error: '会话不存在' });
    }
    // 清除 Agent 会话历史
    clearSessionHistory(sessionId);
    res.json({ success: true });
  } catch (error: any) {
    console.error('[Delete Session] Error:', error);
    res.status(500).json({ error: error?.message || '删除会话失败' });
  }
});

// ============= 数据看板 API =============
app.get('/api/dashboard', (req, res) => {
  try {
    const database = businessDb.getDb();

    // 1. KPI 数据
    const kpiStats = database.prepare(`
      SELECT
        (SELECT COUNT(*) FROM orders) as totalOrders,
        (SELECT COALESCE(SUM(total_amount), 0) FROM orders WHERE status != '已取消') as totalRevenue,
        (SELECT COUNT(*) FROM customers) as totalCustomers,
        (SELECT COUNT(*) FROM employees WHERE status = '在职') as totalEmployees,
        (SELECT COUNT(*) FROM orders WHERE status = '已完成') as completedOrders
    `).get() as any;

    // 2. 月销售趋势（双轴：营收 + 订单数）
    const monthlySales = database.prepare(`
      SELECT
        strftime('%Y-%m', order_date) as month,
        SUM(total_amount) as revenue,
        COUNT(*) as orders
      FROM orders
      WHERE status != '已取消'
      GROUP BY strftime('%Y-%m', order_date)
      ORDER BY month
    `).all() as any[];

    // 3. 客户贡献排名
    const customerContribution = database.prepare(`
      SELECT
        c.name,
        SUM(o.total_amount) as revenue,
        COUNT(o.id) as orderCount
      FROM orders o
      JOIN customers c ON o.customer_id = c.id
      WHERE o.status != '已取消'
      GROUP BY o.customer_id
      ORDER BY revenue DESC
    `).all() as any[];

    // 4. 产品品类销售占比
    const categoryRevenue = database.prepare(`
      SELECT
        p.category,
        SUM(oi.subtotal) as revenue
      FROM order_items oi
      JOIN orders o ON oi.order_id = o.id
      JOIN products p ON oi.product_id = p.id
      WHERE o.status != '已取消'
      GROUP BY p.category
      ORDER BY revenue DESC
    `).all() as any[];

    // 5. 订单状态分布
    const orderStatus = database.prepare(`
      SELECT
        status,
        COUNT(*) as count
      FROM orders
      GROUP BY status
    `).all() as any[];

    // 6. 客户雷达图数据（取前5客户，多维度分析）
    const top5Customers = customerContribution.slice(0, 5);
    const customerRadar = database.prepare(`
      SELECT
        c.name as customerName,
        SUM(o.total_amount) as totalRevenue,
        COUNT(DISTINCT o.id) as orderCount,
        COALESCE(SUM(o.total_amount) * 1.0 / COUNT(DISTINCT o.id), 0) as avgOrderValue,
        COUNT(DISTINCT p.category) as categoryCount,
        MAX(o.order_date) as lastOrderDate
      FROM orders o
      JOIN customers c ON o.customer_id = c.id
      LEFT JOIN order_items oi ON o.id = oi.order_id
      LEFT JOIN products p ON oi.product_id = p.id
      WHERE o.status != '已取消'
      GROUP BY o.customer_id
      ORDER BY totalRevenue DESC
      LIMIT 5
    `).all() as any[];

    // 归一化雷达数据（动态取值，兼容任意日期范围）
    const maxRevenue = Math.max(...customerRadar.map(c => c.totalRevenue), 1);
    const maxOrders = Math.max(...customerRadar.map(c => c.orderCount), 1);
    const maxAvg = Math.max(...customerRadar.map(c => c.avgOrderValue), 1);
    const maxCats = Math.max(...customerRadar.map(c => c.categoryCount), 1);
    const allDates = customerRadar.map(c => new Date(c.lastOrderDate).getTime());
    const minDate = Math.min(...allDates);
    const dateSpan = Math.max(...allDates) - minDate || 1;

    const radarData = customerRadar.map(c => ({
      name: c.customerName.length > 6 ? c.customerName.slice(0, 6) + '...' : c.customerName,
      value: [
        Math.round((c.totalRevenue / maxRevenue) * 100),
        Math.round((c.orderCount / maxOrders) * 100),
        Math.round((c.avgOrderValue / maxAvg) * 100),
        Math.round((c.categoryCount / maxCats) * 100),
        Math.round(((new Date(c.lastOrderDate).getTime() - minDate) / dateSpan) * 100),
      ],
    }));

    res.json({
      kpi: kpiStats,
      monthlySales,
      customerContribution,
      categoryRevenue,
      orderStatus,
      radarData,
    });
  } catch (error: any) {
    console.error('[Dashboard] Error:', error);
    res.status(500).json({ error: error?.message || '获取看板数据失败' });
  }
});

// ============= 聊天 API（核心：LangChain Agent 驱动） =============
app.post('/api/chat', async (req, res) => {
  const { sessionId, message, model } = req.body;

  console.log(`\n[Chat] ========== 新请求 ==========`);
  console.log(`[Chat] SessionId: ${sessionId}`);
  console.log(`[Chat] Message: ${message?.slice(0, 100)}${message?.length > 100 ? '...' : ''}`);

  if (!message) {
    return res.status(400).json({ error: '消息不能为空' });
  }

  // 获取或创建会话
  let session = sessionId ? db.getSession(sessionId) : null;
  const now = new Date().toISOString();
  const modelName = process.env.DEEPSEEK_MODEL || 'deepseek-chat';

  if (!session) {
    session = db.createSession({
      id: sessionId || uuidv4(),
      title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
      model: model || modelName,
      created_at: now,
    });
  }

  const selectedModel = model || session.model || modelName;
  const userMessageId = uuidv4();
  const assistantMessageId = uuidv4();

  // 保存用户消息
  try {
    db.createMessage({
      id: userMessageId,
      session_id: session.id,
      role: 'user',
      content: message,
      model: null,
      created_at: now,
      tool_calls: null,
      thinking_steps: null,
    });
  } catch (dbError: any) {
    console.error('[Chat] 保存用户消息失败:', dbError);
    return res.status(500).json({ error: '保存消息失败', detail: dbError?.message });
  }

  // 设置 SSE 头
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');

  // 发送初始化事件
  res.write(`data: ${JSON.stringify({
    type: 'init',
    sessionId: session.id,
    userMessageId,
    assistantMessageId,
    model: selectedModel,
  })}\n\n`);

  try {
    const agent = await getAgent();

    // 工具调用记录
    let toolCalls: Array<{
      id: string;
      name: string;
      input?: Record<string, unknown>;
      status: string;
      result?: string;
      isError?: boolean;
    }> = [];

    // 思考步骤记录
    let thinkingSteps: Array<{ step: string; content: string }> = [];

    // 运行 Agent
    const fullResponse = await runAgentQuery(agent, session.id, message, {
      onThinking: (step, content) => {
        thinkingSteps.push({ step, content });
        res.write(`data: ${JSON.stringify({
          type: 'thinking',
          step,
          content,
        })}\n\n`);
      },
      onToolCall: (toolName, input) => {
        const toolId = uuidv4();
        const toolCall = {
          id: toolId,
          name: toolName,
          input,
          status: 'running',
        };
        toolCalls.push(toolCall);
        res.write(`data: ${JSON.stringify({
          type: 'tool',
          id: toolId,
          name: toolName,
          input,
          status: 'running',
        })}\n\n`);
      },
      onToolResult: (toolName, output) => {
        const tool = toolCalls.find(t => t.name === toolName && t.status === 'running');
        if (tool) {
          tool.status = 'completed';
          tool.result = output.length > 2000 ? output.slice(0, 2000) + '...' : output;
          res.write(`data: ${JSON.stringify({
            type: 'tool_result',
            toolId: tool.id,
            content: tool.result,
            isError: false,
          })}\n\n`);
        }
      },
      onToken: (token) => {
        res.write(`data: ${JSON.stringify({ type: 'text', content: token })}\n\n`);
      },
      onError: (error) => {
        res.write(`data: ${JSON.stringify({ type: 'error', message: error })}\n\n`);
      },
    });

    // 确保所有工具标记为完成
    toolCalls.forEach(tool => {
      if (tool.status === 'running') {
        tool.status = 'completed';
        res.write(`data: ${JSON.stringify({
          type: 'tool_result',
          toolId: tool.id,
          content: tool.result || '已完成',
        })}\n\n`);
      }
    });

    // 发送完成事件
    res.write(`data: ${JSON.stringify({ type: 'done' })}\n\n`);

    // 保存助手消息
    db.createMessage({
      id: assistantMessageId,
      session_id: session.id,
      role: 'assistant',
      content: fullResponse,
      model: selectedModel,
      created_at: new Date().toISOString(),
      tool_calls: toolCalls.length > 0 ? JSON.stringify(toolCalls) : null,
      thinking_steps: thinkingSteps.length > 0 ? JSON.stringify(thinkingSteps) : null,
    });

    // 更新会话标题
    const messages = db.getMessagesBySession(session.id);
    if (messages.length <= 2) {
      db.updateSession(session.id, {
        title: message.slice(0, 30) + (message.length > 30 ? '...' : ''),
        model: selectedModel,
      });
    }

    console.log(`[Chat] 请求完成 ✓`);
    res.end();
  } catch (error: any) {
    console.error(`[Chat] 错误:`, error);
    const errorMessage = error?.message || '处理请求时发生错误';
    res.write(`data: ${JSON.stringify({ type: 'error', message: errorMessage })}\n\n`);
    res.end();
  }
});

// ============= 启动服务器 =============
// 静态文件服务（生产模式：serve 已构建的前端 dist）
const distPath = path.join(__dirname, '..', 'dist');
app.use(express.static(distPath));

// SPA fallback：所有非 API 路由都返回 index.html
app.get('*', (req, res) => {
  if (!req.path.startsWith('/api')) {
    res.sendFile(path.join(distPath, 'index.html'));
  }
});

app.listen(PORT, () => {
  console.log(`
╔════════════════════════════════════════════╗
║                                            ║
║     ◉ 智能数据查询 Agent 已启动            ║
║                                            ║
║     地址: http://localhost:${PORT}            ║
║     模型: ${process.env.DEEPSEEK_MODEL || 'deepseek-chat'}               ║
║     数据库: SQLite (data/)                 ║
║                                            ║
╚════════════════════════════════════════════╝
  `);
});

export default app;

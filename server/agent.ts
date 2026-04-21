import { ChatOpenAI } from '@langchain/openai';
import { AgentExecutor, createToolCallingAgent } from 'langchain/agents';
import { ChatPromptTemplate, MessagesPlaceholder } from '@langchain/core/prompts';
import { RunnableWithMessageHistory } from '@langchain/core/runnables';
import { ChatMessageHistory } from 'langchain/stores/message/in_memory';
import { BaseMessage } from '@langchain/core/messages';
import { BaseCallbackHandler } from '@langchain/core/callbacks/base';
import { allTools } from './tools.js';

// 系统提示词
const SYSTEM_PROMPT = `你是一个专业的智能数据查询助手，帮助用户通过自然语言查询公司业务数据库。

## 你的核心能力
1. **理解用户意图**：将自然语言问题转化为数据库查询
2. **Schema 探索**：不确定数据库结构时，先用 explore_schema 工具了解表和字段
3. **安全查询**：使用 execute_sql 工具执行 SELECT 查询，系统会自动进行安全校验
4. **业务知识**：遇到不熟悉的业务术语时，用 search_knowledge 工具搜索知识库

## 工作流程
1. 分析用户问题，判断需要查询什么数据
2. 如果不确定数据库结构，先调用 explore_schema 了解表结构
3. 如果遇到不熟悉的业务概念，调用 search_knowledge 查找解释
4. 编写 SQL 查询并调用 execute_sql 执行
5. 对查询结果进行解读和分析，用清晰的方式呈现给用户

## 重要规则
- 只执行 SELECT 查询，绝不修改数据
- SQL 语法要正确，注意表名和字段名的准确性
- 如果查询失败，检查错误信息，修正 SQL 后重试
- 查询结果要用中文解读，帮助用户理解数据含义
- 如果用户的问题模糊，主动询问以明确需求
- 对于复杂分析，可以先查数据再给出洞察和建议

## 数据库概况
这是一个公司运营数据库，包含以下业务领域：
- 部门管理（departments）
- 员工信息（employees）
- 产品管理（products）
- 客户管理（customers）
- 订单管理（orders）
- 订单明细（order_items）

## 回答风格
- 数据展示优先使用表格格式
- 给出数据解读和业务洞察
- 适当提供趋势分析和建议
- 语言简洁专业，避免冗余`;

// 会话历史存储（内存中，按 sessionId 隔离）
const sessionHistories = new Map<string, ChatMessageHistory>();

// 历史消息窗口大小：只保留最近 N 轮对话，防止上下文膨胀导致 maxIterations 耗尽
const MAX_HISTORY_MESSAGES = 10; // 约 2-3 轮完整对话（每轮 3-5 条消息）

function getMessageHistory(sessionId: string) {
  if (!sessionHistories.has(sessionId)) {
    sessionHistories.set(sessionId, new ChatMessageHistory());
  }
  return sessionHistories.get(sessionId)!;
}

/**
 * 裁剪历史消息，只保留最近的消息
 * 防止上下文过长导致 Agent 迭代次数耗尽
 * 
 * 直接操作 InMemoryChatMessageHistory 的 messages 数组：
 * - 避免 getMessages()/clear()/addMessage() 的异步问题
 * - 保留完整的消息元数据（tool_call_id 等），不会丢失 ToolMessage 关联信息
 * 
 * 裁剪时确保不会在 AIMessage(tool_calls) 和对应的 ToolMessage 之间截断，
 * 避免导致 tool_call_id 对不上的 API 错误
 */
function trimHistory(history: ChatMessageHistory, maxMessages: number): void {
  if (history.messages.length <= maxMessages) return;

  // 先做简单截断
  let kept = history.messages.slice(-maxMessages);

  // 如果截断后第一条是 ToolMessage，说明它的 AIMessage(tool_calls) 被截掉了
  // OpenAI API 要求每个 ToolMessage 必须有对应的 AIMessage.tool_calls，否则报错
  // 所以要往前找到对应的 AIMessage 并一起保留
  if (kept.length > 0 && kept[0]._getType() === 'tool') {
    const firstToolCallId = (kept[0] as any).tool_call_id;
    // 在被截掉的部分中，从后往前找包含该 tool_call_id 的 AIMessage
    const removed = history.messages.slice(0, -maxMessages);
    for (let i = removed.length - 1; i >= 0; i--) {
      const msg = removed[i];
      if (msg._getType() === 'ai') {
        const aiMsg = msg as any;
        if (aiMsg.tool_calls?.some((tc: any) => tc.id === firstToolCallId)) {
          // 把这条 AIMessage 补回来
          kept = [msg, ...kept];
          break;
        }
      }
    }
  }

  history.messages = kept;
}

// 清理旧会话（防止内存泄漏）
const MAX_SESSIONS = 100;
function cleanupOldSessions() {
  if (sessionHistories.size > MAX_SESSIONS) {
    const keys = Array.from(sessionHistories.keys());
    // 删除最旧的一半
    const toDelete = keys.slice(0, Math.floor(keys.length / 2));
    for (const key of toDelete) {
      sessionHistories.delete(key);
    }
  }
}

// SSE 事件类型
export interface ThinkingStep {
  type: 'thinking';
  step: string;
  content: string;
}

export interface ToolCallEvent {
  type: 'tool_call';
  toolName: string;
  input: Record<string, unknown>;
}

export interface ToolResultEvent {
  type: 'tool_result';
  toolName: string;
  output: string;
}

export type AgentEvent = ThinkingStep | ToolCallEvent | ToolResultEvent;

// 回调接口
export interface AgentCallbacks {
  onThinking?: (step: string, content: string) => void;
  onToolCall?: (toolName: string, input: Record<string, unknown>) => void;
  onToolResult?: (toolName: string, output: string) => void;
  onToken?: (token: string) => void;
  onError?: (error: string) => void;
}

/**
 * 创建 LangChain Agent
 */
export async function createQueryAgent(
  apiKey: string,
  baseURL: string,
  modelName: string,
) {
  // 初始化 DeepSeek LLM（通过 OpenAI 兼容接口）
  const llm = new ChatOpenAI({
    apiKey,
    modelName,
    configuration: { baseURL },
    temperature: 0.1, // 低温度，提高 SQL 生成准确性
    streaming: true,
  });

  // 创建 Prompt 模板
  const prompt = ChatPromptTemplate.fromMessages([
    ['system', SYSTEM_PROMPT],
    new MessagesPlaceholder('chat_history'),
    ['human', '{input}'],
    new MessagesPlaceholder('agent_scratchpad'),
  ]);

  // 创建 Tool Calling Agent
  const agent = await createToolCallingAgent({
    llm,
    tools: allTools,
    prompt,
  });

  // 创建 Agent Executor
  const agentExecutor = new AgentExecutor({
    agent,
    tools: allTools,
    maxIterations: 15, // 增大到 15，留足空间处理多轮对话+工具调用
    verbose: false,
  });

  // 包装为支持会话历史的 Runnable
  const agentWithHistory = new RunnableWithMessageHistory({
    runnable: agentExecutor,
    getMessageHistory: (sessionId) => getMessageHistory(sessionId),
    inputMessagesKey: 'input',
    historyMessagesKey: 'chat_history',
  });

  return agentWithHistory;
}

/**
 * 运行 Agent 查询（流式）
 */
export async function runAgentQuery(
  agent: RunnableWithMessageHistory<Record<string, any>, BaseMessage>,
  sessionId: string,
  query: string,
  callbacks: AgentCallbacks,
): Promise<string> {
  let fullResponse = '';
  
  try {
    callbacks.onThinking?.('分析问题', `正在理解您的问题："${query}"`);

    // 裁剪历史消息，防止上下文膨胀
    const history = getMessageHistory(sessionId);
    trimHistory(history, MAX_HISTORY_MESSAGES);

    // 创建自定义 CallbackHandler，捕获 LLM 的 token 级流式输出
    // handleLLMNewToken 只在 LLM 输出文本内容时触发（tool_calls 的 token 会被 OpenAI SDK 跳过）
    const streamHandler = BaseCallbackHandler.fromMethods({
      name: 'StreamTokenHandler',
      async handleLLMNewToken(token: string) {
        // 逐 token 转发给前端
        if (token) {
          fullResponse += token;
          callbacks.onToken?.(token);
        }
      },
    });

    const stream = await agent.stream(
      { input: query },
      { 
        configurable: { sessionId },
        callbacks: [streamHandler],
      },
    );

    let currentToolName = '';
    
    for await (const chunk of stream) {
      // 处理 Agent 的中间步骤（工具调用 + 工具结果）
      // AgentExecutor.stream() 的 chunk 格式为 { intermediateSteps: AgentStep[] }
      // 每个 AgentStep = { action: { tool, toolInput, ... }, observation: string }
      if (chunk.intermediateSteps && chunk.intermediateSteps.length > 0) {
        for (const step of chunk.intermediateSteps) {
          const { action, observation } = step;
          currentToolName = action.tool;
          const toolInput = typeof action.toolInput === 'string' 
            ? { input: action.toolInput } 
            : action.toolInput as Record<string, unknown>;
          
          // 发送工具调用事件
          callbacks.onToolCall?.(action.tool, toolInput);
          
          // 发送思考步骤
          const toolDescriptions: Record<string, string> = {
            'explore_schema': '探索数据库结构',
            'execute_sql': '执行数据查询',
            'search_knowledge': '搜索业务知识',
          };
          callbacks.onThinking?.(
            toolDescriptions[action.tool] || '调用工具',
            `正在使用 ${action.tool} 工具...`
          );

          // 发送工具结果事件
          const output = typeof observation === 'string' 
            ? observation 
            : JSON.stringify(observation);
          callbacks.onToolResult?.(action.tool, output);
        }
      }

      // 处理最终输出
      // AgentExecutor.stream() 完成时 chunk 格式为 { output: "..." }
      // 注意：token 级流式已通过 handleLLMNewToken 实时发送，这里只做 fallback
      if (chunk.output && !fullResponse) {
        fullResponse = chunk.output;
        // 如果 token 流没有触发（理论上不应该），直接发送完整输出
        callbacks.onToken?.(chunk.output);
      }
    }

    // 如果没有收集到输出，尝试用 invoke 获取
    if (!fullResponse) {
      const result = await agent.invoke(
        { input: query },
        { configurable: { sessionId } },
      );
      fullResponse = result.output || '抱歉，无法获取查询结果。';
    }

  } catch (error: any) {
    const errorMsg = error?.message || String(error);
    callbacks.onError?.(errorMsg);
    fullResponse = `查询过程中出现错误: ${errorMsg}`;
  }

  // 清理
  cleanupOldSessions();

  return fullResponse;
}

/**
 * 清除指定会话的历史
 */
export function clearSessionHistory(sessionId: string): void {
  sessionHistories.delete(sessionId);
}

export default {
  createQueryAgent,
  runAgentQuery,
  clearSessionHistory,
};

/**
 * 类型定义
 */

export interface Model {
  modelId: string;
  name: string;
  description?: string;
}

export interface ToolCall {
  id: string;
  name: string;
  input?: Record<string, unknown>;
  status: 'running' | 'completed' | 'error';
  result?: string;
  isError?: boolean;
}

/**
 * 思考步骤
 */
export interface ThinkingStep {
  step: string;
  content: string;
}

/**
 * 内容块类型 - 支持文字、工具调用和思考步骤按顺序排列
 */
export type ContentBlock =
  | { type: 'text'; text: string }
  | { type: 'tool_use'; toolCall: ToolCall }
  | { type: 'thinking'; step: string; content: string };

export interface Message {
  id: string;
  role: 'user' | 'assistant';
  content: string;
  model?: string;
  timestamp: Date;
  isStreaming?: boolean;
  toolCalls?: ToolCall[];
  thinkingSteps?: ThinkingStep[];
  contentBlocks?: ContentBlock[];
}

export interface Session {
  id: string;
  title: string;
  model: string;
  createdAt: Date;
  messages: Message[];
}

export type Theme = 'light' | 'dark';

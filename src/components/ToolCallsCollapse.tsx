import { useState, useEffect, useMemo } from 'react';
import { Loading } from 'tdesign-react';
import {
  ChevronDownIcon,
  ChevronUpIcon,
  CheckCircleFilledIcon,
  CloseCircleFilledIcon,
} from 'tdesign-icons-react';
import { Database, Search, Brain, Wrench } from 'lucide-react';
import { ToolCall } from '../types';

interface ToolCallsCollapseProps {
  toolCalls: ToolCall[];
  isStreaming?: boolean;
}

// 工具图标映射
const getToolIcon = (toolName: string) => {
  const name = toolName.toLowerCase();
  if (name === 'explore_schema') return { icon: Database, color: '#722ed1' };
  if (name === 'execute_sql') return { icon: Database, color: '#1890ff' };
  if (name === 'search_knowledge') return { icon: Search, color: '#52c41a' };
  return { icon: Wrench, color: 'var(--td-text-color-secondary)' };
};

// 工具友好名称
const getToolDisplayName = (toolName: string) => {
  const name = toolName.toLowerCase();
  if (name === 'explore_schema') return '探索数据库结构';
  if (name === 'execute_sql') return '执行 SQL 查询';
  if (name === 'search_knowledge') return '搜索业务知识';
  return toolName;
};

export function ToolCallsCollapse({ toolCalls, isStreaming = false }: ToolCallsCollapseProps) {
  const [isExpanded, setIsExpanded] = useState(false);
  const [expandedToolIds, setExpandedToolIds] = useState<Set<string>>(new Set());

  const toggleToolExpanded = (toolId: string) => {
    setExpandedToolIds(prev => {
      const next = new Set(prev);
      if (next.has(toolId)) next.delete(toolId);
      else next.add(toolId);
      return next;
    });
  };

  const allCompleted = toolCalls.every(tool => tool.status === 'completed' || tool.status === 'error');
  const hasRunning = toolCalls.some(tool => tool.status === 'running');

  useEffect(() => {
    if (toolCalls.length === 1 && hasRunning) {
      setIsExpanded(true);
    } else if (allCompleted && !isStreaming) {
      setIsExpanded(false);
    }
  }, [toolCalls.length, hasRunning, allCompleted, isStreaming]);

  const renderToolDetail = (tool: ToolCall) => {
    const isRunning = tool.status === 'running';
    const isCompleted = tool.status === 'completed';
    const isError = tool.status === 'error' || tool.isError;
    const { icon: ToolIcon, color: iconColor } = getToolIcon(tool.name);
    const toolExpanded = expandedToolIds.has(tool.id);
    const displayName = getToolDisplayName(tool.name);

    return (
      <div
        key={tool.id}
        className="rounded-lg overflow-hidden transition-all"
        style={{ backgroundColor: 'var(--td-bg-color-secondarycontainer)' }}
      >
        <div
          className="flex items-center gap-2 px-3 py-2 cursor-pointer"
          onClick={() => toggleToolExpanded(tool.id)}
        >
          {isRunning ? (
            <Loading size="small" />
          ) : isCompleted && !isError ? (
            <CheckCircleFilledIcon style={{ color: 'var(--td-success-color)' }} />
          ) : (
            <CloseCircleFilledIcon style={{ color: 'var(--td-error-color)' }} />
          )}
          <ToolIcon size={16} style={{ color: iconColor }} />
          <span
            className="flex-1 text-sm font-medium truncate"
            style={{ color: 'var(--td-text-color-primary)' }}
          >
            {displayName}
          </span>
          <span
            className="text-xs"
            style={{ color: 'var(--td-text-color-placeholder)' }}
          >
            {isRunning ? '执行中...' : isError ? '失败' : '完成'}
          </span>
          {toolExpanded ? (
            <ChevronUpIcon size={14} style={{ color: 'var(--td-text-color-placeholder)' }} />
          ) : (
            <ChevronDownIcon size={14} style={{ color: 'var(--td-text-color-placeholder)' }} />
          )}
        </div>

        {toolExpanded && tool.input && (
          <div
            className="px-3 py-2 text-xs font-mono whitespace-pre-wrap break-all max-h-24 overflow-y-auto border-t"
            style={{
              color: 'var(--td-text-color-secondary)',
              borderColor: 'var(--td-component-stroke)',
              backgroundColor: 'var(--td-bg-color-container)',
            }}
          >
            <span style={{ color: 'var(--td-text-color-placeholder)' }}>输入: </span>
            {JSON.stringify(tool.input, null, 2).slice(0, 300)}
          </div>
        )}

        {toolExpanded && tool.result && (
          <div
            className="px-3 py-2 text-xs font-mono whitespace-pre-wrap break-all max-h-40 overflow-y-auto border-t"
            style={{
              color: isError ? 'var(--td-error-color)' : 'var(--td-text-color-secondary)',
              borderColor: 'var(--td-component-stroke)',
              backgroundColor: 'var(--td-bg-color-container)',
            }}
          >
            <span style={{ color: 'var(--td-text-color-placeholder)' }}>{isError ? '错误: ' : '结果: '}</span>
            {tool.result.length > 1000 ? tool.result.slice(0, 1000) + '...' : tool.result}
          </div>
        )}
      </div>
    );
  };

  // 收缩横条
  const renderCollapseBar = () => (
    <div
      className="flex items-center justify-between px-3 py-2 rounded-lg cursor-pointer transition-all hover:opacity-80"
      style={{ backgroundColor: 'var(--td-bg-color-component)' }}
      onClick={() => setIsExpanded(!isExpanded)}
    >
      <div className="flex items-center gap-1.5">
        {isExpanded ? (
          <ChevronUpIcon size={16} style={{ color: 'var(--td-text-color-secondary)' }} />
        ) : (
          <ChevronDownIcon size={16} style={{ color: 'var(--td-text-color-secondary)' }} />
        )}
        {hasRunning ? (
          <Loading size="small" />
        ) : (
          <CheckCircleFilledIcon size={16} style={{ color: 'var(--td-success-color)' }} />
        )}
        <span className="text-sm" style={{ color: 'var(--td-text-color-primary)' }}>
          {hasRunning ? '执行中...' : isExpanded ? '收起步骤' : '查看步骤'}
        </span>
        {toolCalls.length > 1 && (
          <span className="text-xs" style={{ color: 'var(--td-text-color-placeholder)' }}>
            ({toolCalls.length})
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        {toolCalls.map((tool, i) => {
          const { icon: Icon, color } = getToolIcon(tool.name);
          return <Icon key={i} size={12} style={{ color }} />;
        })}
      </div>
    </div>
  );

  if (toolCalls.length === 1) {
    const tool = toolCalls[0];
    if (tool.status === 'running') {
      return <div className="w-full">{renderToolDetail(tool)}</div>;
    }
    return (
      <div className="w-full space-y-2">
        {renderCollapseBar()}
        {isExpanded && <div className="space-y-2 pl-2">{renderToolDetail(tool)}</div>}
      </div>
    );
  }

  return (
    <div className="w-full space-y-2">
      {renderCollapseBar()}
      {isExpanded && (
        <div className="space-y-2 pl-2">
          {toolCalls.map(tool => renderToolDetail(tool))}
        </div>
      )}
    </div>
  );
}

export default ToolCallsCollapse;

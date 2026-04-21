import { useRef, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { Model, Session } from '../types';
import { ChatMessages } from '../components/ChatMessages';
import { ChatInput } from '../components/ChatInput';

interface ChatPageProps {
  currentSession: Session | undefined;
  models: Model[];
  selectedModel: string;
  isLoading: boolean;
  inputValue: string;
  onSendMessage: (message: string, options?: { navigate?: (path: string) => void }) => void;
  onStop: () => void;
  onInputChange: (value: string) => void;
  onModelChange: (modelId: string) => void;
}

export function ChatPage({
  currentSession,
  models,
  selectedModel,
  isLoading,
  inputValue,
  onSendMessage,
  onStop,
  onInputChange,
  onModelChange,
}: ChatPageProps) {
  const navigate = useNavigate();
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // 自动滚动
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [currentSession?.messages]);

  const handleSend = useCallback((message: string) => {
    if (!currentSession) {
      onSendMessage(message, {
        navigate: (path) => navigate(path),
      });
    } else {
      onSendMessage(message);
    }
  }, [currentSession, onSendMessage, navigate]);

  const showWelcome = !currentSession || currentSession.messages.length === 0;

  return (
    <>
      <div className="flex-1 overflow-y-auto p-6">
        {showWelcome ? (
          <div className="flex flex-col items-center justify-center h-full">
            <div className="w-full max-w-lg">
              {/* Logo */}
              <div className="text-center mb-8">
                <div
                  className="w-16 h-16 rounded-2xl flex items-center justify-center mb-4 shadow-lg mx-auto"
                  style={{
                    background: 'linear-gradient(135deg, var(--td-brand-color), var(--td-brand-color-hover))',
                  }}
                >
                  <span className="text-3xl font-bold text-white">Q</span>
                </div>
                <h2
                  className="text-2xl font-semibold mb-2"
                  style={{ color: 'var(--td-text-color-primary)' }}
                >
                  智能数据查询
                </h2>
                <p style={{ color: 'var(--td-text-color-secondary)' }}>
                  用自然语言查询业务数据库
                </p>
              </div>

              {/* 示例问题 */}
              <div className="space-y-3">
                <p className="text-sm font-medium" style={{ color: 'var(--td-text-color-primary)' }}>
                  试试这些问题：
                </p>
                {[
                  '各部门的平均薪资是多少？',
                  '销售额最高的前5个客户是谁？',
                  '哪些产品的库存不足？',
                  '每个月的订单金额趋势如何？',
                  '毛利率最高的产品有哪些？',
                ].map((question, i) => (
                  <div
                    key={i}
                    className="px-4 py-3 rounded-xl cursor-pointer transition-all hover:opacity-80"
                    style={{
                      backgroundColor: 'var(--td-bg-color-component)',
                      borderLeft: '3px solid var(--td-brand-color)',
                    }}
                    onClick={() => handleSend(question)}
                  >
                    <span
                      className="text-sm"
                      style={{ color: 'var(--td-text-color-primary)' }}
                    >
                      {question}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        ) : (
          <ChatMessages
            messages={currentSession!.messages}
            models={models}
            messagesEndRef={messagesEndRef}
          />
        )}
      </div>

      <ChatInput
        inputValue={inputValue}
        selectedModel={selectedModel}
        models={models}
        isLoading={isLoading}
        onSend={handleSend}
        onStop={onStop}
        onChange={onInputChange}
        onModelChange={onModelChange}
      />
    </>
  );
}

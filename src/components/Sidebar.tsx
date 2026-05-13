import { Button, Tooltip } from 'tdesign-react';
import { AddIcon, DeleteIcon } from 'tdesign-icons-react';
import { LayoutDashboard, MessageSquare } from 'lucide-react';
import { APP_CONFIG } from '../config';
import { Session } from '../types';
import { useNavigate, useLocation } from 'react-router-dom';

interface SidebarProps {
  sessions: Session[];
  currentSessionId: string | null;
  sidebarOpen: boolean;
  onNewChat: () => void;
  onSelectSession: (sessionId: string) => void;
  onDeleteSession: (sessionId: string) => void;
}

export function Sidebar({
  sessions,
  currentSessionId,
  sidebarOpen,
  onNewChat,
  onSelectSession,
  onDeleteSession,
}: SidebarProps) {
  const navigate = useNavigate();
  const location = useLocation();
  const isDashboard = location.pathname === '/';

  return (
    <aside
      className="flex flex-col flex-shrink-0 transition-all duration-300 overflow-hidden"
      style={{
        width: sidebarOpen ? 260 : 0,
        backgroundColor: 'var(--td-bg-color-container)',
      }}
    >
      {/* Logo */}
      <div className="h-14 px-4 flex items-center flex-shrink-0">
        <div className="flex items-center gap-2.5">
          <div
            className="w-8 h-8 rounded-lg flex items-center justify-center"
            style={{ backgroundColor: 'var(--td-brand-color)' }}
          >
            <span className="text-white text-sm font-bold">{APP_CONFIG.nameInitial}</span>
          </div>
          <span
            className="text-lg font-semibold"
            style={{ color: 'var(--td-text-color-primary)' }}
          >
            {APP_CONFIG.name}
          </span>
        </div>
      </div>

      {/* 导航按钮 */}
      <div className="px-3 space-y-1">
        {/* 数据看板 */}
        <div
          className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg cursor-pointer transition-colors duration-200"
          style={{
            backgroundColor: isDashboard
              ? 'var(--td-brand-color-light)'
              : 'transparent',
            color: isDashboard
              ? 'var(--td-brand-color)'
              : 'var(--td-text-color-secondary)',
          }}
          onClick={() => navigate('/')}
          onMouseEnter={(e) => {
            if (!isDashboard) {
              e.currentTarget.style.backgroundColor = 'var(--td-bg-color-component-hover)';
            }
          }}
          onMouseLeave={(e) => {
            if (!isDashboard) {
              e.currentTarget.style.backgroundColor = 'transparent';
            }
          }}
        >
          <LayoutDashboard size={16} />
          <span className="text-sm font-medium">数据看板</span>
        </div>

        {/* 新对话按钮 */}
        <Button
          icon={<MessageSquare size={16} />}
          onClick={onNewChat}
          block
          variant={isDashboard ? 'outline' : 'base'}
          style={isDashboard ? {} : {
            backgroundColor: 'var(--td-brand-color)',
            borderColor: 'var(--td-brand-color)',
            color: '#fff',
          }}
        >
          <span className="flex items-center gap-2">
            <AddIcon />
            新对话
          </span>
        </Button>
      </div>

      {/* 会话列表 */}
      <div className="flex-1 overflow-y-auto p-2 space-y-1">
        {sessions.map(session => (
          <div
            key={session.id}
            className="flex items-center gap-2.5 px-3 py-2.5 rounded-lg cursor-pointer transition-colors duration-200 group"
            style={{
              backgroundColor: session.id === currentSessionId
                ? 'var(--td-brand-color-light)'
                : 'transparent',
              color: session.id === currentSessionId
                ? 'var(--td-brand-color)'
                : 'var(--td-text-color-secondary)',
            }}
            onClick={() => onSelectSession(session.id)}
            onMouseEnter={(e) => {
              if (session.id !== currentSessionId) {
                e.currentTarget.style.backgroundColor = 'var(--td-bg-color-component-hover)';
              }
            }}
            onMouseLeave={(e) => {
              if (session.id !== currentSessionId) {
                e.currentTarget.style.backgroundColor = 'transparent';
              }
            }}
          >
            <span className="flex-1 truncate text-sm">{session.title}</span>
            <Tooltip content="删除会话">
              <Button
                className="opacity-0 group-hover:opacity-100 transition-opacity"
                variant="text"
                shape="circle"
                size="medium"
                icon={<DeleteIcon />}
                onClick={(e) => {
                  e.stopPropagation();
                  onDeleteSession(session.id);
                }}
              />
            </Tooltip>
          </div>
        ))}
      </div>
    </aside>
  );
}

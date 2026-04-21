/**
 * PM2 生产配置（Unix/Linux/macOS）
 *
 * 使用方法：
 * 1. 确保已安装 PM2：npm install -g pm2
 * 2. 配置 .env 文件（从 .env.example 复制）
 * 3. 执行：pm2 start ecosystem.config.js
 *
 * Windows 用户请参考 ecosystem.config.example.cjs
 */
module.exports = {
  apps: [
    {
      name: 'smart-query-agent',
      script: 'npx',
      args: 'tsx server/index.ts',
      env: {
        NODE_ENV: 'production',
        PORT: 3002,
      },
      out_file: './logs/out.log',
      error_file: './logs/error.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
      merge_logs: true,
      max_restarts: 10,
      restart_delay: 3000,
      watch: false,
      max_memory_restart: '512M',
      autorestart: true,
      kill_timeout: 5000,
    },
  ],
};

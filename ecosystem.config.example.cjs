/**
 * PM2 生产配置示例（Windows）
 *
 * 使用方法：
 * 1. 复制此文件为 ecosystem.config.cjs
 * 2. 将 script 改为你实际的 node.exe 路径（运行 `where node` 查询）
 * 3. 将 cwd 改为项目实际路径
 * 4. 在 env 中填入你的 DeepSeek API Key
 * 5. 执行：pm2 start ecosystem.config.cjs
 *
 * 注意：ecosystem.config.cjs 已被 .gitignore 排除，请勿提交含 API Key 的文件
 */
module.exports = {
  apps: [
    {
      name: 'smart-query-agent',
      // Windows: 使用 `where node` 查询实际路径
      script: 'C:/path/to/node.exe',
      args: '/absolute/path/to/project/node_modules/tsx/dist/cli.mjs server/index.ts',
      cwd: '/absolute/path/to/smart-query-agent',
      env: {
        NODE_ENV: 'production',
        PORT: '3002',
        DEEPSEEK_API_KEY: 'your-deepseek-api-key',
        DEEPSEEK_BASE_URL: 'https://api.deepseek.com',
        DEEPSEEK_MODEL: 'deepseek-chat',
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

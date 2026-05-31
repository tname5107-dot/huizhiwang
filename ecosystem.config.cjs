// PM2 进程管理配置
// 使用: pm2 start ecosystem.config.cjs
module.exports = {
  apps: [
    {
      name: 'huizhiwang-api',
      cwd: './server',
      script: 'npx',
      args: 'tsx src/index.ts',
      env: {
        NODE_ENV: 'production',
      },
      // 自动重启
      autorestart: true,
      max_restarts: 10,
      // 日志
      error_file: './logs/api-error.log',
      out_file: './logs/api-out.log',
      log_date_format: 'YYYY-MM-DD HH:mm:ss',
    },
  ],
}

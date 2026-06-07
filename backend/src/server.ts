import express from 'express';
import cors from 'cors';
import authRoutes from './routes/auth';
import equipmentRoutes from './routes/equipment';
import borrowRoutes from './routes/borrow';
import renewalRoutes from './routes/renewal';
import db from './database';

async function main() {
  await db.init();

  const app = express();
  const PORT = process.env.PORT || 3001;

  app.use(cors());
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
  });

  app.use('/api/auth', authRoutes);
  app.use('/api/equipment', equipmentRoutes);
  app.use('/api/borrow', borrowRoutes);
  app.use('/api/renewal', renewalRoutes);

  app.use((err: Error, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
    console.error(err.stack);
    res.status(500).json({ error: '服务器内部错误' });
  });

  app.listen(PORT, () => {
    console.log(`设备借用登记平台后端服务已启动: http://localhost:${PORT}`);
    console.log('');
    console.log('默认账号:');
    console.log('  管理员: admin / admin123');
    console.log('  普通用户: zhangsan / user123');
    console.log('  普通用户: lisi / user123');
  });
}

main().catch(err => {
  console.error('启动失败:', err);
  process.exit(1);
});

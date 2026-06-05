import { Router } from 'express';
import bcrypt from 'bcryptjs';
import db from '../database';
import { generateToken, authMiddleware } from '../middleware/auth';

const router = Router();

router.post('/login', (req, res) => {
  const { username, password } = req.body;
  if (!username || !password) {
    return res.status(400).json({ error: '用户名和密码不能为空' });
  }

  const user = db.get('SELECT * FROM users WHERE username = ?', [username]);
  if (!user) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }

  const valid = bcrypt.compareSync(password, user.password);
  if (!valid) {
    return res.status(401).json({ error: '用户名或密码错误' });
  }

  const token = generateToken({
    userId: user.id,
    username: user.username,
    role: user.role,
    name: user.name,
  });

  res.json({
    token,
    user: {
      id: user.id,
      username: user.username,
      name: user.name,
      department: user.department,
      role: user.role,
    },
  });
});

router.get('/me', authMiddleware, (req, res) => {
  const user = db.get('SELECT id, username, name, department, role, created_at FROM users WHERE id = ?', [req.user!.userId]);
  res.json(user);
});

router.get('/users', authMiddleware, (_req, res) => {
  const users = db.query('SELECT id, username, name, department, role, created_at FROM users ORDER BY created_at DESC');
  res.json(users);
});

export default router;

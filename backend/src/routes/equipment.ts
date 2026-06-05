import { Router } from 'express';
import db from '../database';
import { authMiddleware, adminMiddleware } from '../middleware/auth';

const router = Router();

router.get('/', authMiddleware, (req, res) => {
  const { category, status, keyword } = req.query;
  let sql = 'SELECT * FROM equipment WHERE 1=1';
  const params: any[] = [];

  if (category) {
    sql += ' AND category = ?';
    params.push(category);
  }
  if (status) {
    sql += ' AND status = ?';
    params.push(status);
  }
  if (keyword) {
    sql += ' AND (name LIKE ? OR model LIKE ? OR description LIKE ?)';
    const kw = `%${keyword}%`;
    params.push(kw, kw, kw);
  }
  sql += ' ORDER BY created_at DESC';

  const equipment = db.query(sql, params);
  res.json(equipment);
});

router.get('/categories', authMiddleware, (_req, res) => {
  const rows = db.query('SELECT DISTINCT category FROM equipment WHERE category IS NOT NULL ORDER BY category') as { category: string }[];
  res.json(rows.map(c => c.category));
});

router.get('/:id', authMiddleware, (req, res) => {
  const equipment = db.get('SELECT * FROM equipment WHERE id = ?', [req.params.id]);
  if (!equipment) {
    return res.status(404).json({ error: '设备不存在' });
  }
  res.json(equipment);
});

router.post('/', authMiddleware, adminMiddleware, (req, res) => {
  const { name, category, model, serial_number, description, location } = req.body;
  if (!name || !category) {
    return res.status(400).json({ error: '设备名称和分类不能为空' });
  }

  const info = db.run(
    'INSERT INTO equipment (name, category, model, serial_number, description, location) VALUES (?, ?, ?, ?, ?, ?)',
    [name, category, model || null, serial_number || null, description || null, location || null]
  );

  const equipment = db.get('SELECT * FROM equipment WHERE id = ?', [info.lastInsertRowid]);
  res.status(201).json(equipment);
});

router.put('/:id', authMiddleware, adminMiddleware, (req, res) => {
  const existing = db.get('SELECT * FROM equipment WHERE id = ?', [req.params.id]);
  if (!existing) {
    return res.status(404).json({ error: '设备不存在' });
  }

  const { name, category, model, serial_number, description, location, status } = req.body;

  const newName = name ?? existing.name;
  const newCategory = category ?? existing.category;
  const newModel = model !== undefined ? (model || null) : existing.model;
  const newSerial = serial_number !== undefined ? (serial_number || null) : existing.serial_number;
  const newDesc = description !== undefined ? (description || null) : existing.description;
  const newLoc = location !== undefined ? (location || null) : existing.location;
  const newStatus = status ?? existing.status;

  db.run(
    'UPDATE equipment SET name=?, category=?, model=?, serial_number=?, description=?, location=?, status=? WHERE id=?',
    [newName, newCategory, newModel, newSerial, newDesc, newLoc, newStatus, req.params.id]
  );

  const equipment = db.get('SELECT * FROM equipment WHERE id = ?', [req.params.id]);
  res.json(equipment);
});

router.delete('/:id', authMiddleware, adminMiddleware, (req, res) => {
  const existing = db.get('SELECT * FROM equipment WHERE id = ?', [req.params.id]);
  if (!existing) {
    return res.status(404).json({ error: '设备不存在' });
  }

  const activeBorrow = db.get(
    "SELECT * FROM borrow_records WHERE equipment_id = ? AND status IN ('pending', 'approved', 'borrowed')",
    [req.params.id]
  );
  if (activeBorrow) {
    return res.status(400).json({ error: '该设备存在进行中的借用记录，无法删除' });
  }

  db.run('DELETE FROM equipment WHERE id = ?', [req.params.id]);
  res.json({ message: '删除成功' });
});

export default router;

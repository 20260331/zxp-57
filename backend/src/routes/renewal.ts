import { Router } from 'express';
import db from '../database';
import { authMiddleware, adminMiddleware } from '../middleware/auth';

const router = Router();

const SOON_EXPIRING_DAYS = 3;

function normalizeDate(dateStr: string): Date {
  const d = new Date(dateStr);
  d.setHours(0, 0, 0, 0);
  return d;
}

function today(): Date {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date);
  d.setDate(d.getDate() + days);
  d.setHours(0, 0, 0, 0);
  return d;
}

function isOverdue(expectedReturnDate: string, status: string): boolean {
  if (status !== 'borrowed') return false;
  return normalizeDate(expectedReturnDate) < today();
}

function daysUntilReturn(expectedReturnDate: string): number {
  return Math.ceil((normalizeDate(expectedReturnDate).getTime() - today().getTime()) / (1000 * 60 * 60 * 24));
}

function isSoonExpiring(expectedReturnDate: string, status: string): boolean {
  if (status !== 'borrowed') return false;
  if (isOverdue(expectedReturnDate, status)) return false;
  const days = daysUntilReturn(expectedReturnDate);
  return days >= 0 && days <= SOON_EXPIRING_DAYS;
}

const RENEWAL_JOIN_SQL = `
  SELECT rr.*,
    e.name as equipment_name, e.category as equipment_category, e.model as equipment_model, e.serial_number,
    u.name as user_name, u.department as user_department, u.username,
    a.name as approver_name,
    br.purpose as original_purpose, br.borrowed_at
  FROM renewal_requests rr
  LEFT JOIN equipment e ON rr.equipment_id = e.id
  LEFT JOIN users u ON rr.user_id = u.id
  LEFT JOIN users a ON rr.approved_by = a.id
  LEFT JOIN borrow_records br ON rr.borrow_record_id = br.id
`;

function withRenewalDetails(rows: any[]) {
  return rows.filter(r => r && r.id).map(row => {
    const overdue = isOverdue(row.new_expected_return_date || '', 'borrowed');
    const soon = !overdue && isSoonExpiring(row.new_expected_return_date || '', 'borrowed');
    return {
      ...row,
      is_overdue: overdue,
      is_soon_expiring: soon,
      days_until_return: row.new_expected_return_date ? daysUntilReturn(row.new_expected_return_date) : null,
    };
  });
}

router.get('/', authMiddleware, (req, res) => {
  const { status, mine, borrow_record_id } = req.query;
  let sql = RENEWAL_JOIN_SQL + ' WHERE 1=1';
  const params: any[] = [];

  if (mine === 'true' && req.user) {
    sql += ' AND rr.user_id = ?';
    params.push(req.user.userId);
  }
  if (status) {
    sql += ' AND rr.status = ?';
    params.push(status);
  }
  if (borrow_record_id) {
    sql += ' AND rr.borrow_record_id = ?';
    params.push(borrow_record_id);
  }
  sql += ' ORDER BY rr.created_at DESC';

  const records = db.query(sql, params);
  res.json(withRenewalDetails(records));
});

router.get('/:id', authMiddleware, (req, res) => {
  const record = db.get(RENEWAL_JOIN_SQL + ' WHERE rr.id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '续借申请不存在' });
  }
  res.json(withRenewalDetails([record])[0] || record);
});

router.post('/', authMiddleware, (req, res) => {
  const { borrow_record_id, reason, new_expected_return_date } = req.body;
  if (!borrow_record_id || !reason || !new_expected_return_date) {
    return res.status(400).json({ error: '借用记录、续借原因和新的预计归还日期不能为空' });
  }

  const borrowRecord = db.get('SELECT * FROM borrow_records WHERE id = ?', [borrow_record_id]);
  if (!borrowRecord) {
    return res.status(404).json({ error: '借用记录不存在' });
  }
  if (borrowRecord.user_id !== req.user!.userId) {
    return res.status(403).json({ error: '只能为自己的借用记录申请续借' });
  }
  if (borrowRecord.status !== 'borrowed') {
    return res.status(400).json({ error: '仅借用中的设备可以申请续借' });
  }

  const newDate = normalizeDate(new_expected_return_date);
  const origDate = normalizeDate(borrowRecord.expected_return_date);
  const t = today();

  if (t > origDate) {
    return res.status(400).json({ error: '该借用已逾期，请先归还设备后再重新申请借用' });
  }
  if (newDate < t) {
    return res.status(400).json({ error: '新的归还日期不能早于今天' });
  }
  if (newDate.getTime() === origDate.getTime()) {
    return res.status(400).json({ error: '新的归还日期必须晚于当前预计归还日期' });
  }
  if (newDate < origDate) {
    return res.status(400).json({ error: '新的归还日期必须晚于当前预计归还日期' });
  }

  const pendingRenewal = db.get(
    "SELECT * FROM renewal_requests WHERE borrow_record_id = ? AND status = 'pending'",
    [borrow_record_id]
  );
  if (pendingRenewal) {
    return res.status(400).json({ error: '该借用记录已有待审批的续借申请' });
  }

  const info = db.run(
    `INSERT INTO renewal_requests (borrow_record_id, equipment_id, user_id, reason, original_expected_return_date, new_expected_return_date, status)
     VALUES (?, ?, ?, ?, ?, ?, 'pending')`,
    [borrow_record_id, borrowRecord.equipment_id, req.user!.userId, reason, borrowRecord.expected_return_date, new_expected_return_date]
  );

  const record = db.get(RENEWAL_JOIN_SQL + ' WHERE rr.id = ?', [info.lastInsertRowid]);
  if (record) {
    res.status(201).json(withRenewalDetails([record])[0]);
  } else {
    res.status(201).json({ id: info.lastInsertRowid, message: '续借申请已提交' });
  }
});

router.post('/:id/approve', authMiddleware, adminMiddleware, (req, res) => {
  const record = db.get('SELECT * FROM renewal_requests WHERE id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '续借申请不存在' });
  }
  if (record.status !== 'pending') {
    return res.status(400).json({ error: '该续借申请状态不允许审批' });
  }

  const newDate = normalizeDate(record.new_expected_return_date);
  if (newDate < today()) {
    return res.status(400).json({ error: '申请的续借归还日期已过期，无法批准，请取消后重新申请' });
  }

  db.run(
    `UPDATE renewal_requests SET status = 'approved', approved_by = ?, approved_at = DATETIME('now') WHERE id = ?`,
    [req.user!.userId, req.params.id]
  );

  db.run(
    `UPDATE borrow_records SET expected_return_date = ? WHERE id = ?`,
    [record.new_expected_return_date, record.borrow_record_id]
  );

  const updated = db.get(RENEWAL_JOIN_SQL + ' WHERE rr.id = ?', [req.params.id]);
  res.json(withRenewalDetails([updated])[0] || updated);
});

router.post('/:id/reject', authMiddleware, adminMiddleware, (req, res) => {
  const { remarks } = req.body;
  const record = db.get('SELECT * FROM renewal_requests WHERE id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '续借申请不存在' });
  }
  if (record.status !== 'pending') {
    return res.status(400).json({ error: '该续借申请状态不允许拒绝' });
  }

  db.run(
    `UPDATE renewal_requests SET status = 'rejected', approved_by = ?, approved_at = DATETIME('now'), remarks = ? WHERE id = ?`,
    [req.user!.userId, remarks || null, req.params.id]
  );

  const updated = db.get(RENEWAL_JOIN_SQL + ' WHERE rr.id = ?', [req.params.id]);
  res.json(withRenewalDetails([updated])[0] || updated);
});

router.post('/:id/cancel', authMiddleware, (req, res) => {
  const record = db.get('SELECT * FROM renewal_requests WHERE id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '续借申请不存在' });
  }
  if (record.user_id !== req.user!.userId && req.user!.role !== 'admin') {
    return res.status(403).json({ error: '只能取消自己的续借申请' });
  }
  if (record.status !== 'pending') {
    return res.status(400).json({ error: '该状态不允许取消' });
  }

  db.run("UPDATE renewal_requests SET status = 'cancelled' WHERE id = ?", [req.params.id]);
  res.json({ message: '已取消续借申请' });
});

export default router;

import { Router } from 'express';
import db from '../database';
import { authMiddleware, adminMiddleware } from '../middleware/auth';

const router = Router();

const SOON_EXPIRING_DAYS = 3;

function isOverdue(expectedReturnDate: string, status: string): boolean {
  if (status !== 'borrowed') return false;
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expected = new Date(expectedReturnDate);
  expected.setHours(0, 0, 0, 0);
  return expected < today;
}

function daysUntilReturn(expectedReturnDate: string): number {
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const expected = new Date(expectedReturnDate);
  expected.setHours(0, 0, 0, 0);
  return Math.ceil((expected.getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

function isSoonExpiring(expectedReturnDate: string, status: string): boolean {
  if (status !== 'borrowed') return false;
  if (isOverdue(expectedReturnDate, status)) return false;
  const days = daysUntilReturn(expectedReturnDate);
  return days >= 0 && days <= SOON_EXPIRING_DAYS;
}

function withDetails(rows: any[]) {
  return rows.filter(r => r && r.id).map(row => {
    const overdue = isOverdue(row.expected_return_date || '', row.status || '');
    const soon = !overdue && isSoonExpiring(row.expected_return_date || '', row.status || '');
    const renewalStats = db.get(
      `SELECT 
        COUNT(*) as total,
        SUM(CASE WHEN status = 'pending' THEN 1 ELSE 0 END) as pending
       FROM renewal_requests WHERE borrow_record_id = ?`,
      [row.id]
    );
    return {
      ...row,
      is_overdue: overdue,
      is_soon_expiring: soon,
      days_until_return: row.expected_return_date ? daysUntilReturn(row.expected_return_date) : null,
      has_pending_renewal: (renewalStats?.pending || 0) > 0,
      renewal_count: renewalStats?.total || 0,
    };
  });
}

const RECORD_JOIN_SQL = `
    SELECT br.*,
      e.name as equipment_name, e.category as equipment_category, e.model as equipment_model, e.serial_number,
      u.name as user_name, u.department as user_department, u.username,
      a.name as approver_name
    FROM borrow_records br
    LEFT JOIN equipment e ON br.equipment_id = e.id
    LEFT JOIN users u ON br.user_id = u.id
    LEFT JOIN users a ON br.approved_by = a.id
`;

router.get('/', authMiddleware, (req, res) => {
  const { status, equipment_id, user_id, mine } = req.query;
  let sql = RECORD_JOIN_SQL + ' WHERE 1=1';
  const params: any[] = [];

  if (mine === 'true' && req.user) {
    sql += ' AND br.user_id = ?';
    params.push(req.user.userId);
  }
  if (user_id) {
    sql += ' AND br.user_id = ?';
    params.push(user_id);
  }
  if (equipment_id) {
    sql += ' AND br.equipment_id = ?';
    params.push(equipment_id);
  }
  if (status) {
    if (status === 'overdue') {
      sql += " AND br.status = 'borrowed' AND br.expected_return_date < DATE('now')";
    } else if (status === 'soon') {
      sql += " AND br.status = 'borrowed' AND br.expected_return_date >= DATE('now') AND br.expected_return_date <= DATE('now', '+' || ? || ' days')";
      params.push(SOON_EXPIRING_DAYS);
    } else {
      sql += ' AND br.status = ?';
      params.push(status);
    }
  }
  sql += ' ORDER BY br.created_at DESC';

  const records = db.query(sql, params);
  res.json(withDetails(records));
});

router.get('/:id', authMiddleware, (req, res) => {
  const record = db.get(RECORD_JOIN_SQL + ' WHERE br.id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '记录不存在' });
  }
  res.json(withDetails([record])[0] || record);
});

router.post('/', authMiddleware, (req, res) => {
  const { equipment_id, purpose, expected_return_date } = req.body;
  if (!equipment_id || !purpose || !expected_return_date) {
    return res.status(400).json({ error: '设备、用途和预计归还日期不能为空' });
  }

  const equipment = db.get('SELECT * FROM equipment WHERE id = ?', [equipment_id]);
  if (!equipment) {
    return res.status(404).json({ error: '设备不存在' });
  }

  const pendingOrBorrowed = db.get(
    `SELECT * FROM borrow_records WHERE equipment_id = ? AND status IN ('pending', 'approved', 'borrowed')`,
    [equipment_id]
  );
  if (pendingOrBorrowed) {
    return res.status(400).json({ error: '该设备已有待审批或借用中的申请' });
  }

  const info = db.run(
    `INSERT INTO borrow_records (equipment_id, user_id, purpose, expected_return_date, status)
     VALUES (?, ?, ?, ?, 'pending')`,
    [equipment_id, req.user!.userId, purpose, expected_return_date]
  );

  const record = db.get(RECORD_JOIN_SQL + ' WHERE br.id = ?', [info.lastInsertRowid]);
  if (record) {
    res.status(201).json(withDetails([record])[0]);
  } else {
    res.status(201).json({ id: info.lastInsertRowid, message: '申请已提交' });
  }
});

router.post('/:id/approve', authMiddleware, adminMiddleware, (req, res) => {
  const record = db.get('SELECT * FROM borrow_records WHERE id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '记录不存在' });
  }
  if (record.status !== 'pending') {
    return res.status(400).json({ error: '该申请状态不允许审批' });
  }

  db.run(
    `UPDATE borrow_records SET status = 'approved', approved_by = ?, approved_at = DATETIME('now') WHERE id = ?`,
    [req.user!.userId, req.params.id]
  );
  db.run("UPDATE equipment SET status = 'reserved' WHERE id = ?", [record.equipment_id]);

  const updated = db.get(RECORD_JOIN_SQL + ' WHERE br.id = ?', [req.params.id]);
  res.json(withDetails([updated])[0] || updated);
});

router.post('/:id/reject', authMiddleware, adminMiddleware, (req, res) => {
  const { remarks } = req.body;
  const record = db.get('SELECT * FROM borrow_records WHERE id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '记录不存在' });
  }
  if (record.status !== 'pending') {
    return res.status(400).json({ error: '该申请状态不允许拒绝' });
  }

  db.run(
    `UPDATE borrow_records SET status = 'rejected', approved_by = ?, approved_at = DATETIME('now'), remarks = ? WHERE id = ?`,
    [req.user!.userId, remarks || null, req.params.id]
  );

  const updated = db.get(RECORD_JOIN_SQL + ' WHERE br.id = ?', [req.params.id]);
  res.json(withDetails([updated])[0] || updated);
});

router.post('/:id/lend', authMiddleware, adminMiddleware, (req, res) => {
  const record = db.get('SELECT * FROM borrow_records WHERE id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '记录不存在' });
  }
  if (record.status !== 'approved') {
    return res.status(400).json({ error: '该申请未通过审批，无法借出' });
  }

  db.run(`UPDATE borrow_records SET status = 'borrowed', borrowed_at = DATETIME('now') WHERE id = ?`, [req.params.id]);
  db.run("UPDATE equipment SET status = 'in_use' WHERE id = ?", [record.equipment_id]);

  const updatedLend = db.get(RECORD_JOIN_SQL + ' WHERE br.id = ?', [req.params.id]);
  res.json(withDetails([updatedLend])[0] || updatedLend);
});

router.post('/:id/return', authMiddleware, adminMiddleware, (req, res) => {
  const { remarks } = req.body;
  const record = db.get('SELECT * FROM borrow_records WHERE id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '记录不存在' });
  }
  if (record.status !== 'borrowed') {
    return res.status(400).json({ error: '该设备未处于借出状态' });
  }

  db.run(
    `UPDATE borrow_records SET status = 'returned', actual_return_date = DATE('now'), returned_at = DATETIME('now'), remarks = COALESCE(?, remarks) WHERE id = ?`,
    [remarks || null, req.params.id]
  );
  db.run("UPDATE equipment SET status = 'available' WHERE id = ?", [record.equipment_id]);

  const updatedReturn = db.get(RECORD_JOIN_SQL + ' WHERE br.id = ?', [req.params.id]);
  res.json(withDetails([updatedReturn])[0] || updatedReturn);
});

router.post('/:id/cancel', authMiddleware, (req, res) => {
  const record = db.get('SELECT * FROM borrow_records WHERE id = ?', [req.params.id]);
  if (!record) {
    return res.status(404).json({ error: '记录不存在' });
  }
  if (record.user_id !== req.user!.userId && req.user!.role !== 'admin') {
    return res.status(403).json({ error: '只能取消自己的申请' });
  }
  if (!['pending', 'approved'].includes(record.status)) {
    return res.status(400).json({ error: '该状态不允许取消' });
  }

  db.run("UPDATE borrow_records SET status = 'cancelled' WHERE id = ?", [req.params.id]);

  const remaining = db.get(
    `SELECT COUNT(*) as count FROM borrow_records WHERE equipment_id = ? AND status IN ('pending', 'approved', 'borrowed') AND id != ?`,
    [record.equipment_id, req.params.id]
  );
  if (remaining.count === 0) {
    db.run("UPDATE equipment SET status = 'available' WHERE id = ?", [record.equipment_id]);
  }

  res.json({ message: '已取消申请' });
});

router.get('/stats/overview', authMiddleware, adminMiddleware, (_req, res) => {
  const totalEquip = db.get("SELECT COUNT(*) as count FROM equipment");
  const availableEquip = db.get("SELECT COUNT(*) as count FROM equipment WHERE status = 'available'");
  const inUseEquip = db.get("SELECT COUNT(*) as count FROM equipment WHERE status = 'in_use'");
  const pendingApprovals = db.get("SELECT COUNT(*) as count FROM borrow_records WHERE status = 'pending'");
  const pendingRenewals = db.get("SELECT COUNT(*) as count FROM renewal_requests WHERE status = 'pending'");
  const overdue = db.get(`SELECT COUNT(*) as count FROM borrow_records WHERE status = 'borrowed' AND expected_return_date < DATE('now')`);
  const activeBorrows = db.get("SELECT COUNT(*) as count FROM borrow_records WHERE status = 'borrowed'");
  const soonExpiring = db.get(
    `SELECT COUNT(*) as count FROM borrow_records WHERE status = 'borrowed' AND expected_return_date >= DATE('now') AND expected_return_date <= DATE('now', '+' || ? || ' days')`,
    [SOON_EXPIRING_DAYS]
  );

  res.json({
    total_equipment: totalEquip.count,
    available_equipment: availableEquip.count,
    in_use_equipment: inUseEquip.count,
    pending_approvals: pendingApprovals.count,
    pending_renewals: pendingRenewals.count,
    overdue_count: overdue.count,
    active_borrows: activeBorrows.count,
    soon_expiring_count: soonExpiring.count,
  });
});

export default router;

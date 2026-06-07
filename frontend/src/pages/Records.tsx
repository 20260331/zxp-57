import { useState, useEffect, useRef } from 'react';
import api from '../api';
import { BorrowRecord, User, RenewalRequest } from '../types';
import { getStatusBadge, getRenewalStatusBadge, formatDate, formatDateTime, daysBetween } from '../utils';
import Modal from '../components/Modal';

export default function Records() {
  const [list, setList] = useState<BorrowRecord[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [status, setStatus] = useState('');
  const [userId, setUserId] = useState('');
  const [keyword, setKeyword] = useState('');
  const [startDate, setStartDate] = useState('');
  const [endDate, setEndDate] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<BorrowRecord | null>(null);
  const [detailRenewals, setDetailRenewals] = useState<RenewalRequest[]>([]);
  const debounceRef = useRef<any>(null);

  useEffect(() => {
    loadUsers();
  }, []);

  useEffect(() => {
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(loadData, 300);
    return () => clearTimeout(debounceRef.current);
  }, [status, userId, keyword, startDate, endDate]);

  const loadUsers = async () => {
    const res = await api.get('/auth/users');
    setUsers(res.data);
  };

  const loadData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (status) params.status = status;
      if (userId) params.user_id = userId;
      const res = await api.get('/borrow', { params });
      let data = res.data;
      if (keyword) {
        const kw = keyword.toLowerCase();
        data = data.filter((r: BorrowRecord) =>
          r.equipment_name?.toLowerCase().includes(kw) ||
          r.user_name?.toLowerCase().includes(kw) ||
          r.purpose?.toLowerCase().includes(kw)
        );
      }
      if (startDate) {
        data = data.filter((r: BorrowRecord) => new Date(r.created_at) >= new Date(startDate));
      }
      if (endDate) {
        const d = new Date(endDate);
        d.setDate(d.getDate() + 1);
        data = data.filter((r: BorrowRecord) => new Date(r.created_at) < d);
      }
      setList(data);
    } finally {
      setLoading(false);
    }
  };

  const loadDetailRenewals = async (record: BorrowRecord) => {
    try {
      const res = await api.get('/renewal', { params: { borrow_record_id: record.id } });
      setDetailRenewals(res.data);
    } catch (err) {
      setDetailRenewals([]);
    }
  };

  const openDetail = async (record: BorrowRecord) => {
    setDetail(record);
    await loadDetailRenewals(record);
  };

  const stats = {
    total: list.length,
    returned: list.filter(r => r.status === 'returned').length,
    borrowed: list.filter(r => r.status === 'borrowed').length,
    overdue: list.filter(r => r.is_overdue).length,
  };

  if (loading && list.length === 0) return <div className="loading"><div className="spinner"></div>加载中...</div>;

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">借用历史</h2>
        <p className="page-subtitle">查看所有借用记录，可多条件筛选</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card">
          <div className="stat-value stat-primary">{stats.total}</div>
          <div className="stat-label">总记录数</div>
        </div>
        <div className="stat-card">
          <div className="stat-value stat-success">{stats.returned}</div>
          <div className="stat-label">已归还</div>
        </div>
        <div className="stat-card">
          <div className="stat-value stat-primary">{stats.borrowed}</div>
          <div className="stat-label">借用中</div>
        </div>
        <div className="stat-card">
          <div className="stat-value stat-danger">{stats.overdue}</div>
          <div className="stat-label">逾期记录</div>
        </div>
      </div>

      <div className="toolbar">
        <input
          className="input"
          placeholder="搜索设备、借用人、用途..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
          style={{ width: '260px' }}
        />
        <select className="select" value={userId} onChange={(e) => setUserId(e.target.value)}>
          <option value="">全部借用人</option>
          {users.map(u => <option key={u.id} value={u.id}>{u.name}（{u.department}）</option>)}
        </select>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">全部状态</option>
          <option value="pending">待审批</option>
          <option value="approved">已批准</option>
          <option value="borrowed">借用中</option>
          <option value="returned">已归还</option>
          <option value="rejected">已拒绝</option>
          <option value="cancelled">已取消</option>
          <option value="overdue">已逾期</option>
        </select>
        <input
          type="date"
          className="input"
          placeholder="开始日期"
          value={startDate}
          onChange={(e) => setStartDate(e.target.value)}
        />
        <input
          type="date"
          className="input"
          placeholder="结束日期"
          value={endDate}
          onChange={(e) => setEndDate(e.target.value)}
        />
        <div className="toolbar-spacer" />
        <button className="btn btn-secondary btn-sm" onClick={() => {
          setStatus(''); setUserId(''); setKeyword(''); setStartDate(''); setEndDate('');
        }}>重置</button>
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📚</div>
          <p>暂无符合条件的记录</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>借用人</th>
              <th>部门</th>
              <th>设备</th>
              <th>用途</th>
              <th>申请时间</th>
              <th>借出</th>
              <th>预计归还</th>
              <th>实际归还</th>
              <th>状态</th>
              <th>续借</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const badge = getStatusBadge(r.status, r.is_overdue);
              return (
                <tr key={r.id}>
                  <td>#{r.id}</td>
                  <td>{r.user_name}</td>
                  <td>{r.user_department}</td>
                  <td>{r.equipment_name}</td>
                  <td style={{ maxWidth: '140px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.purpose}</td>
                  <td>{formatDate(r.created_at)}</td>
                  <td>{formatDate(r.borrowed_at)}</td>
                  <td style={r.is_overdue ? { color: '#dc2626', fontWeight: 600 } : undefined}>
                    {formatDate(r.expected_return_date)}
                  </td>
                  <td>{formatDate(r.actual_return_date)}</td>
                  <td><span className={`badge ${badge.className}`}>{badge.text}</span></td>
                  <td>
                    {r.has_pending_renewal ? (
                      <span className="badge badge-yellow">审批中</span>
                    ) : r.renewal_count && r.renewal_count > 0 ? (
                      <span className="badge badge-purple">{r.renewal_count}次</span>
                    ) : (
                      <span style={{ color: '#9ca3af', fontSize: '13px' }}>-</span>
                    )}
                  </td>
                  <td>
                    <button className="btn btn-secondary btn-sm" onClick={() => openDetail(r)}>详情</button>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {detail && (
        <Modal
          title="记录详情"
          onClose={() => { setDetail(null); setDetailRenewals([]); }}
          width="600px"
        >
          <div className="detail-row">
            <div className="detail-label">记录ID</div>
            <div className="detail-value">#{detail.id}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">借用人</div>
            <div className="detail-value">{detail.user_name}（{detail.user_department}）</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备</div>
            <div className="detail-value">{detail.equipment_name} [{detail.equipment_category}]</div>
          </div>
          {detail.equipment_model && (
            <div className="detail-row">
              <div className="detail-label">型号</div>
              <div className="detail-value">{detail.equipment_model}</div>
            </div>
          )}
          <div className="detail-row">
            <div className="detail-label">用途</div>
            <div className="detail-value">{detail.purpose}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">申请时间</div>
            <div className="detail-value">{formatDateTime(detail.created_at)}</div>
          </div>
          {detail.approver_name && (
            <div className="detail-row">
              <div className="detail-label">审批</div>
              <div className="detail-value">{detail.approver_name} · {formatDateTime(detail.approved_at)}</div>
            </div>
          )}
          <div className="detail-row">
            <div className="detail-label">借出时间</div>
            <div className="detail-value">{formatDateTime(detail.borrowed_at)}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">预计归还</div>
            <div className={`detail-value ${detail.is_overdue ? 'overdue' : ''}`}>
              {formatDate(detail.expected_return_date)}
              {detail.is_overdue && `（逾期 ${daysBetween(detail.expected_return_date, new Date().toISOString())} 天）`}
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">实际归还</div>
            <div className="detail-value">{formatDateTime(detail.returned_at)}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">状态</div>
            <div className="detail-value">
              <span className={`badge ${getStatusBadge(detail.status, detail.is_overdue).className}`}>
                {getStatusBadge(detail.status, detail.is_overdue).text}
              </span>
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">续借次数</div>
            <div className="detail-value">
              {detail.renewal_count && detail.renewal_count > 0 ? `${detail.renewal_count}次` : '无'}
              {detail.has_pending_renewal && (
                <span className="badge badge-yellow" style={{ marginLeft: '8px' }}>续借审批中</span>
              )}
            </div>
          </div>
          {detail.remarks && (
            <div className="detail-row">
              <div className="detail-label">备注</div>
              <div className="detail-value">{detail.remarks}</div>
            </div>
          )}

          {detailRenewals.length > 0 && (
            <div style={{ marginTop: '16px' }}>
              <div style={{ fontWeight: 600, marginBottom: '12px', color: '#374151' }}>续借历史</div>
              <div style={{ border: '1px solid #e5e7eb', borderRadius: '8px', overflow: 'hidden' }}>
                <table className="table" style={{ borderRadius: 0, boxShadow: 'none' }}>
                  <thead>
                    <tr>
                      <th style={{ fontSize: '12px', padding: '8px 12px' }}>申请时间</th>
                      <th style={{ fontSize: '12px', padding: '8px 12px' }}>续借原因</th>
                      <th style={{ fontSize: '12px', padding: '8px 12px' }}>原归还日期</th>
                      <th style={{ fontSize: '12px', padding: '8px 12px' }}>申请归还日期</th>
                      <th style={{ fontSize: '12px', padding: '8px 12px' }}>审批人</th>
                      <th style={{ fontSize: '12px', padding: '8px 12px' }}>状态</th>
                    </tr>
                  </thead>
                  <tbody>
                    {detailRenewals.map(rn => {
                      const badge = getRenewalStatusBadge(rn.status);
                      return (
                        <tr key={rn.id}>
                          <td style={{ fontSize: '13px', padding: '8px 12px' }}>{formatDate(rn.created_at)}</td>
                          <td style={{ fontSize: '13px', padding: '8px 12px', maxWidth: '150px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{rn.reason}</td>
                          <td style={{ fontSize: '13px', padding: '8px 12px' }}>{formatDate(rn.original_expected_return_date)}</td>
                          <td style={{ fontSize: '13px', padding: '8px 12px', color: '#1d4ed8', fontWeight: 500 }}>{formatDate(rn.new_expected_return_date)}</td>
                          <td style={{ fontSize: '13px', padding: '8px 12px' }}>{rn.approver_name || '-'}</td>
                          <td style={{ fontSize: '13px', padding: '8px 12px' }}>
                            <span className={`badge ${badge.className}`} style={{ fontSize: '11px' }}>{badge.text}</span>
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

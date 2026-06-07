import { useState, useEffect } from 'react';
import api from '../api';
import { BorrowRecord, RenewalRequest } from '../types';
import { formatDate, formatDateTime, daysBetween, getRenewalStatusBadge } from '../utils';
import Modal from '../components/Modal';

export default function Track() {
  const [overdueList, setOverdueList] = useState<BorrowRecord[]>([]);
  const [borrowedList, setBorrowedList] = useState<BorrowRecord[]>([]);
  const [soonList, setSoonList] = useState<BorrowRecord[]>([]);
  const [tab, setTab] = useState<'overdue' | 'soon' | 'borrowed'>('overdue');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<BorrowRecord | null>(null);
  const [detailRenewals, setDetailRenewals] = useState<RenewalRequest[]>([]);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [overdueRes, borrowedRes, soonRes] = await Promise.all([
        api.get('/borrow', { params: { status: 'overdue' } }),
        api.get('/borrow', { params: { status: 'borrowed' } }),
        api.get('/borrow', { params: { status: 'soon' } }),
      ]);
      setOverdueList(overdueRes.data);
      setBorrowedList(borrowedRes.data);
      setSoonList(soonRes.data);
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

  const returnItem = async (record: BorrowRecord) => {
    if (!confirm(`确认「${record.equipment_name}」已归还？`)) return;
    try {
      await api.post(`/borrow/${record.id}/return`);
      loadData();
      setDetail(null);
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const displayList = tab === 'overdue' ? overdueList : tab === 'soon' ? soonList : borrowedList;

  if (loading) return <div className="loading"><div className="spinner"></div>加载中...</div>;

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">设备追踪</h2>
        <p className="page-subtitle">快速查看设备占用情况，追踪逾期未还设备</p>
      </div>

      <div className="stats-grid">
        <div className="stat-card" style={{ borderLeft: '4px solid #dc2626' }}>
          <div className="stat-value stat-danger">{overdueList.length}</div>
          <div className="stat-label">逾期未还</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #c2410c' }}>
          <div className="stat-value" style={{ color: '#c2410c' }}>{soonList.length}</div>
          <div className="stat-label">即将到期</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #2563eb' }}>
          <div className="stat-value stat-primary">{borrowedList.length}</div>
          <div className="stat-label">借用中</div>
        </div>
        <div className="stat-card" style={{ borderLeft: '4px solid #6b7280' }}>
          <div className="stat-value" style={{ color: '#6b7280' }}>
            {overdueList.length > 0 ? Math.max(...overdueList.map(r => daysBetween(r.expected_return_date, new Date().toISOString()))) : 0}天
          </div>
          <div className="stat-label">最长逾期</div>
        </div>
      </div>

      <div className="toolbar">
        <div style={{ display: 'flex', gap: '4px', padding: '4px', background: '#f3f4f6', borderRadius: '8px' }}>
          <button
            className={`btn btn-sm ${tab === 'overdue' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('overdue')}
            style={{ background: tab === 'overdue' ? undefined : 'transparent', border: 'none' }}
          >
            逾期未还 ({overdueList.length})
          </button>
          <button
            className={`btn btn-sm ${tab === 'soon' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('soon')}
            style={{ background: tab === 'soon' ? undefined : 'transparent', border: 'none' }}
          >
            即将到期 ({soonList.length})
          </button>
          <button
            className={`btn btn-sm ${tab === 'borrowed' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('borrowed')}
            style={{ background: tab === 'borrowed' ? undefined : 'transparent', border: 'none' }}
          >
            借用中 ({borrowedList.length})
          </button>
        </div>
      </div>

      {displayList.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">{tab === 'overdue' ? '🎉' : tab === 'soon' ? '✅' : '💻'}</div>
          <p>{tab === 'overdue' ? '太棒了！没有逾期设备' : tab === 'soon' ? '没有即将到期的设备' : '暂无正在借用的设备'}</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>设备</th>
              <th>分类</th>
              <th>借用人</th>
              <th>部门</th>
              <th>用途</th>
              <th>借出时间</th>
              <th>应归还日期</th>
              {(tab === 'overdue' || tab === 'soon') && <th>{tab === 'overdue' ? '逾期天数' : '剩余天数'}</th>}
              <th>续借状态</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {displayList.map((r) => {
              const rowBg = tab === 'overdue' ? '#fef2f2' : tab === 'soon' ? '#fffbeb' : undefined;
              const dateColor = tab === 'overdue' ? '#dc2626' : tab === 'soon' ? '#c2410c' : undefined;
              return (
                <tr key={r.id} style={rowBg ? { background: rowBg } : undefined}>
                  <td style={{ fontWeight: 500 }}>{r.equipment_name}</td>
                  <td>{r.equipment_category}</td>
                  <td>{r.user_name}</td>
                  <td>{r.user_department}</td>
                  <td style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.purpose}</td>
                  <td>{formatDateTime(r.borrowed_at)}</td>
                  <td style={dateColor ? { color: dateColor, fontWeight: 600 } : undefined}>
                    {formatDate(r.expected_return_date)}
                  </td>
                  {tab === 'overdue' && (
                    <td>
                      <span className="badge badge-red">
                        {daysBetween(r.expected_return_date, new Date().toISOString())}天
                      </span>
                    </td>
                  )}
                  {tab === 'soon' && (
                    <td>
                      <span className="badge badge-orange">
                        {r.days_until_return === 0 ? '今日到期' : `${r.days_until_return}天`}
                      </span>
                    </td>
                  )}
                  <td>
                    {r.has_pending_renewal ? (
                      <span className="badge badge-yellow">续借审批中</span>
                    ) : r.renewal_count && r.renewal_count > 0 ? (
                      <span className="badge badge-purple">已续借{r.renewal_count}次</span>
                    ) : (
                      <span style={{ color: '#9ca3af', fontSize: '13px' }}>无</span>
                    )}
                  </td>
                  <td>
                    <div className="actions">
                      <button className="btn btn-secondary btn-sm" onClick={() => openDetail(r)}>详情</button>
                      <button className="btn btn-success btn-sm" onClick={() => returnItem(r)}>确认归还</button>
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {detail && (
        <Modal
          title="借用详情"
          onClose={() => { setDetail(null); setDetailRenewals([]); }}
          width="600px"
          footer={
            detail.status === 'borrowed' ? (
              <button className="btn btn-success" onClick={() => returnItem(detail)}>确认归还</button>
            ) : null
          }
        >
          <div className="detail-row">
            <div className="detail-label">设备名称</div>
            <div className="detail-value">{detail.equipment_name}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备分类</div>
            <div className="detail-value">{detail.equipment_category}</div>
          </div>
          {detail.serial_number && (
            <div className="detail-row">
              <div className="detail-label">设备编号</div>
              <div className="detail-value">{detail.serial_number}</div>
            </div>
          )}
          <div className="detail-row">
            <div className="detail-label">借用人</div>
            <div className="detail-value">{detail.user_name}（{detail.user_department}）</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">账号</div>
            <div className="detail-value">{detail.username}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">借用用途</div>
            <div className="detail-value">{detail.purpose}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">借出时间</div>
            <div className="detail-value">{formatDateTime(detail.borrowed_at)}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">应归还日期</div>
            <div className={`detail-value ${detail.is_overdue ? 'overdue' : detail.is_soon_expiring ? 'soon-expiring' : ''}`}>
              {formatDate(detail.expected_return_date)}
              {detail.is_overdue && `（逾期 ${daysBetween(detail.expected_return_date, new Date().toISOString())} 天）`}
              {detail.is_soon_expiring && (detail.days_until_return === 0 ? '（今日到期）' : `（还有 ${detail.days_until_return} 天到期）`)}
            </div>
          </div>
          {detail.approver_name && (
            <div className="detail-row">
              <div className="detail-label">批准人</div>
              <div className="detail-value">{detail.approver_name}</div>
            </div>
          )}
          <div className="detail-row">
            <div className="detail-label">续借状态</div>
            <div className="detail-value">
              {detail.has_pending_renewal ? (
                <span className="badge badge-yellow">续借审批中</span>
              ) : detail.renewal_count && detail.renewal_count > 0 ? (
                <span className="badge badge-purple">已续借{detail.renewal_count}次</span>
              ) : (
                <span style={{ color: '#9ca3af' }}>暂无续借记录</span>
              )}
            </div>
          </div>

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

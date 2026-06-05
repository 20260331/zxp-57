import { useState, useEffect } from 'react';
import api from '../api';
import { BorrowRecord } from '../types';
import { getStatusBadge, formatDate, formatDateTime } from '../utils';
import Modal from '../components/Modal';

export default function Approvals() {
  const [list, setList] = useState<BorrowRecord[]>([]);
  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [loading, setLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectReason, setRejectReason] = useState('');
  const [detail, setDetail] = useState<BorrowRecord | null>(null);

  useEffect(() => {
    loadData();
  }, [tab]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (tab === 'pending') params.status = 'pending';
      const res = await api.get('/borrow', { params });
      setList(res.data);
    } finally {
      setLoading(false);
    }
  };

  const approve = async (record: BorrowRecord) => {
    if (!confirm(`批准 ${record.user_name} 借用「${record.equipment_name}」？`)) return;
    try {
      await api.post(`/borrow/${record.id}/approve`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const reject = async () => {
    if (!rejectingId) return;
    try {
      await api.post(`/borrow/${rejectingId}/reject`, { remarks: rejectReason });
      setRejectingId(null);
      setRejectReason('');
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const lend = async (record: BorrowRecord) => {
    if (!confirm(`确认已将「${record.equipment_name}」交给 ${record.user_name}？`)) return;
    try {
      await api.post(`/borrow/${record.id}/lend`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const returnItem = async (record: BorrowRecord) => {
    if (!confirm(`确认「${record.equipment_name}」已归还？`)) return;
    try {
      await api.post(`/borrow/${record.id}/return`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div>加载中...</div>;

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">审批管理</h2>
        <p className="page-subtitle">处理借用申请，管理借出与归还</p>
      </div>

      <div className="toolbar">
        <div style={{ display: 'flex', gap: '4px', padding: '4px', background: '#f3f4f6', borderRadius: '8px' }}>
          <button
            className={`btn btn-sm ${tab === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('pending')}
            style={{ background: tab === 'pending' ? undefined : 'transparent', border: 'none' }}
          >
            待处理
            {tab === 'pending' && list.length > 0 && (
              <span style={{ marginLeft: '6px', background: 'rgba(255,255,255,0.3)', padding: '1px 8px', borderRadius: '999px', fontSize: '11px' }}>
                {list.filter(r => r.status === 'pending').length}
              </span>
            )}
          </button>
          <button
            className={`btn btn-sm ${tab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('history')}
            style={{ background: tab === 'history' ? undefined : 'transparent', border: 'none' }}
          >
            全部记录
          </button>
        </div>
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">✅</div>
          <p>{tab === 'pending' ? '暂无待处理的申请' : '暂无记录'}</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>申请人</th>
              <th>部门</th>
              <th>设备</th>
              <th>用途</th>
              <th>预计归还</th>
              <th>状态</th>
              <th>申请时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const badge = getStatusBadge(r.status, r.is_overdue);
              return (
                <tr key={r.id}>
                  <td>{r.user_name}</td>
                  <td>{r.user_department}</td>
                  <td>{r.equipment_name}</td>
                  <td style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.purpose}</td>
                  <td>
                    {r.is_overdue ? (
                      <span style={{ color: '#dc2626', fontWeight: 600 }}>{formatDate(r.expected_return_date)}</span>
                    ) : formatDate(r.expected_return_date)}
                  </td>
                  <td><span className={`badge ${badge.className}`}>{badge.text}</span></td>
                  <td>{formatDate(r.created_at)}</td>
                  <td>
                    <div className="actions">
                      <button className="btn btn-secondary btn-sm" onClick={() => setDetail(r)}>详情</button>
                      {r.status === 'pending' && (
                        <>
                          <button className="btn btn-success btn-sm" onClick={() => approve(r)}>批准</button>
                          <button className="btn btn-danger btn-sm" onClick={() => { setRejectingId(r.id); setRejectReason(''); }}>拒绝</button>
                        </>
                      )}
                      {r.status === 'approved' && (
                        <button className="btn btn-primary btn-sm" onClick={() => lend(r)}>确认借出</button>
                      )}
                      {r.status === 'borrowed' && (
                        <button className="btn btn-success btn-sm" onClick={() => returnItem(r)}>确认归还</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {rejectingId && (
        <Modal
          title="拒绝申请"
          onClose={() => { setRejectingId(null); setRejectReason(''); }}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => { setRejectingId(null); setRejectReason(''); }}>取消</button>
              <button className="btn btn-danger" onClick={reject}>确认拒绝</button>
            </>
          }
        >
          <div className="form-group">
            <label className="form-label">拒绝原因（可选）</label>
            <textarea
              className="textarea"
              value={rejectReason}
              onChange={(e) => setRejectReason(e.target.value)}
              placeholder="请填写拒绝原因，将通知申请人"
            />
          </div>
        </Modal>
      )}

      {detail && (
        <Modal title="申请详情" onClose={() => setDetail(null)}>
          <div className="detail-row">
            <div className="detail-label">申请人</div>
            <div className="detail-value">{detail.user_name}（{detail.user_department}）</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备名称</div>
            <div className="detail-value">{detail.equipment_name}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备分类</div>
            <div className="detail-value">{detail.equipment_category}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">借用用途</div>
            <div className="detail-value">{detail.purpose}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">预计归还</div>
            <div className={`detail-value ${detail.is_overdue ? 'overdue' : ''}`}>
              {formatDate(detail.expected_return_date)}
              {detail.is_overdue && '（已逾期）'}
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">申请状态</div>
            <div className="detail-value">
              <span className={`badge ${getStatusBadge(detail.status, detail.is_overdue).className}`}>
                {getStatusBadge(detail.status, detail.is_overdue).text}
              </span>
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">申请时间</div>
            <div className="detail-value">{formatDateTime(detail.created_at)}</div>
          </div>
          {detail.approver_name && (
            <div className="detail-row">
              <div className="detail-label">审批人</div>
              <div className="detail-value">{detail.approver_name} · {formatDateTime(detail.approved_at)}</div>
            </div>
          )}
          {detail.remarks && (
            <div className="detail-row">
              <div className="detail-label">备注</div>
              <div className="detail-value">{detail.remarks}</div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

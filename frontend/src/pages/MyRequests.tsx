import { useState, useEffect } from 'react';
import api from '../api';
import { BorrowRecord } from '../types';
import { getStatusBadge, formatDate, formatDateTime } from '../utils';
import Modal from '../components/Modal';

export default function MyRequests() {
  const [list, setList] = useState<BorrowRecord[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<BorrowRecord | null>(null);

  useEffect(() => {
    loadData();
  }, [status]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params: any = { mine: 'true' };
      if (status) params.status = status;
      const res = await api.get('/borrow', { params });
      setList(res.data);
    } finally {
      setLoading(false);
    }
  };

  const cancelRequest = async (record: BorrowRecord) => {
    if (!confirm('确定取消此申请吗？')) return;
    try {
      await api.post(`/borrow/${record.id}/cancel`);
      loadData();
      setDetail(null);
    } catch (err: any) {
      alert(err.response?.data?.error || '取消失败');
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div>加载中...</div>;

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">我的申请</h2>
        <p className="page-subtitle">查看我提交的所有借用申请</p>
      </div>

      <div className="toolbar">
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">全部状态</option>
          <option value="pending">待审批</option>
          <option value="approved">已批准</option>
          <option value="borrowed">借用中</option>
          <option value="returned">已归还</option>
          <option value="rejected">已拒绝</option>
          <option value="cancelled">已取消</option>
        </select>
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">📋</div>
          <p>暂无申请记录</p>
        </div>
      ) : (
        <table className="table">
          <thead>
            <tr>
              <th>设备</th>
              <th>分类</th>
              <th>借用用途</th>
              <th>预计归还</th>
              <th>状态</th>
              <th>申请时间</th>
              <th>操作</th>
            </tr>
          </thead>
          <tbody>
            {list.map((r) => {
              const badge = getStatusBadge(r.status, r.is_overdue, r.is_soon_expiring);
              return (
                <tr key={r.id} style={r.is_soon_expiring ? { background: '#fffbeb' } : undefined}>
                  <td>{r.equipment_name}</td>
                  <td>{r.equipment_category}</td>
                  <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.purpose}</td>
                  <td>
                    {r.is_overdue ? (
                      <span className="badge badge-red">逾期 · {formatDate(r.expected_return_date)}</span>
                    ) : r.is_soon_expiring ? (
                      <span className="badge badge-orange">
                        {r.days_until_return === 0 ? '今日到期' : `${r.days_until_return}天后到期`} · {formatDate(r.expected_return_date)}
                      </span>
                    ) : formatDate(r.expected_return_date)}
                  </td>
                  <td><span className={`badge ${badge.className}`}>{badge.text}</span></td>
                  <td>{formatDate(r.created_at)}</td>
                  <td>
                    <div className="actions">
                      <button className="btn btn-secondary btn-sm" onClick={() => setDetail(r)}>详情</button>
                      {['pending', 'approved'].includes(r.status) && (
                        <button className="btn btn-danger btn-sm" onClick={() => cancelRequest(r)}>取消</button>
                      )}
                    </div>
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      )}

      {detail && (
        <Modal title="申请详情" onClose={() => setDetail(null)}>
          <div className="detail-row">
            <div className="detail-label">设备名称</div>
            <div className="detail-value">{detail.equipment_name}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备分类</div>
            <div className="detail-value">{detail.equipment_category}</div>
          </div>
          {detail.equipment_model && (
            <div className="detail-row">
              <div className="detail-label">设备型号</div>
              <div className="detail-value">{detail.equipment_model}</div>
            </div>
          )}
          {detail.serial_number && (
            <div className="detail-row">
              <div className="detail-label">设备编号</div>
              <div className="detail-value">{detail.serial_number}</div>
            </div>
          )}
          <div className="detail-row">
            <div className="detail-label">借用用途</div>
            <div className="detail-value">{detail.purpose}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">申请时间</div>
            <div className="detail-value">{formatDateTime(detail.created_at)}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">预计归还</div>
            <div className={`detail-value ${detail.is_overdue ? 'overdue' : detail.is_soon_expiring ? 'soon-expiring' : ''}`}>
              {formatDate(detail.expected_return_date)}
              {detail.is_overdue && '（已逾期）'}
              {detail.is_soon_expiring && (detail.days_until_return === 0 ? '（今日到期）' : `（还有 ${detail.days_until_return} 天到期）`)}
            </div>
          </div>
          {detail.actual_return_date && (
            <div className="detail-row">
              <div className="detail-label">实际归还</div>
              <div className="detail-value">{formatDate(detail.actual_return_date)}</div>
            </div>
          )}
          <div className="detail-row">
            <div className="detail-label">申请状态</div>
            <div className="detail-value">
              <span className={`badge ${getStatusBadge(detail.status, detail.is_overdue, detail.is_soon_expiring).className}`}>
                {getStatusBadge(detail.status, detail.is_overdue, detail.is_soon_expiring).text}
              </span>
            </div>
          </div>
          {detail.approver_name && (
            <div className="detail-row">
              <div className="detail-label">审批人</div>
              <div className="detail-value">{detail.approver_name}（{formatDateTime(detail.approved_at)}）</div>
            </div>
          )}
          {detail.borrowed_at && (
            <div className="detail-row">
              <div className="detail-label">借出时间</div>
              <div className="detail-value">{formatDateTime(detail.borrowed_at)}</div>
            </div>
          )}
          {detail.returned_at && (
            <div className="detail-row">
              <div className="detail-label">归还时间</div>
              <div className="detail-value">{formatDateTime(detail.returned_at)}</div>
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

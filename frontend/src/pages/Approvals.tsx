import { useState, useEffect } from 'react';
import api from '../api';
import { BorrowRecord, RenewalRequest } from '../types';
import { getStatusBadge, getRenewalStatusBadge, formatDate, formatDateTime } from '../utils';
import Modal from '../components/Modal';

export default function Approvals() {
  const [list, setList] = useState<BorrowRecord[]>([]);
  const [renewalList, setRenewalList] = useState<RenewalRequest[]>([]);
  const [tab, setTab] = useState<'pending' | 'history'>('pending');
  const [subTab, setSubTab] = useState<'borrow' | 'renewal'>('borrow');
  const [loading, setLoading] = useState(true);
  const [rejectingId, setRejectingId] = useState<number | null>(null);
  const [rejectingType, setRejectingType] = useState<'borrow' | 'renewal'>('borrow');
  const [rejectReason, setRejectReason] = useState('');
  const [detail, setDetail] = useState<BorrowRecord | null>(null);
  const [renewalDetail, setRenewalDetail] = useState<RenewalRequest | null>(null);

  useEffect(() => {
    loadData();
  }, [tab, subTab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (subTab === 'borrow') {
        const params: any = {};
        if (tab === 'pending') params.status = 'pending';
        const res = await api.get('/borrow', { params });
        setList(res.data);
      } else {
        const params: any = {};
        if (tab === 'pending') params.status = 'pending';
        const res = await api.get('/renewal', { params });
        setRenewalList(res.data);
      }
    } finally {
      setLoading(false);
    }
  };

  const pendingBorrowCount = subTab === 'borrow' && tab === 'pending' ? list.filter(r => r.status === 'pending').length : 0;
  const pendingRenewalCount = subTab === 'renewal' && tab === 'pending' ? renewalList.filter(r => r.status === 'pending').length : 0;

  const approve = async (record: BorrowRecord) => {
    if (!confirm(`批准 ${record.user_name} 借用「${record.equipment_name}」？`)) return;
    try {
      await api.post(`/borrow/${record.id}/approve`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const approveRenewal = async (record: RenewalRequest) => {
    if (!confirm(`批准 ${record.user_name} 续借「${record.equipment_name}」？\n新归还日期：${formatDate(record.new_expected_return_date)}`)) return;
    try {
      await api.post(`/renewal/${record.id}/approve`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '操作失败');
    }
  };

  const reject = async () => {
    if (!rejectingId) return;
    try {
      if (rejectingType === 'borrow') {
        await api.post(`/borrow/${rejectingId}/reject`, { remarks: rejectReason });
      } else {
        await api.post(`/renewal/${rejectingId}/reject`, { remarks: rejectReason });
      }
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
        <p className="page-subtitle">处理借用申请和续借申请，管理借出与归还</p>
      </div>

      <div className="toolbar">
        <div style={{ display: 'flex', gap: '4px', padding: '4px', background: '#f3f4f6', borderRadius: '8px' }}>
          <button
            className={`btn btn-sm ${tab === 'pending' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('pending')}
            style={{ background: tab === 'pending' ? undefined : 'transparent', border: 'none' }}
          >
            待处理
          </button>
          <button
            className={`btn btn-sm ${tab === 'history' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => setTab('history')}
            style={{ background: tab === 'history' ? undefined : 'transparent', border: 'none' }}
          >
            全部记录
          </button>
        </div>
        {tab === 'pending' && (
          <div style={{ display: 'flex', gap: '4px', padding: '4px', background: '#f3f4f6', borderRadius: '8px' }}>
            <button
              className={`btn btn-sm ${subTab === 'borrow' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSubTab('borrow')}
              style={{ background: subTab === 'borrow' ? undefined : 'transparent', border: 'none' }}
            >
              借用申请
              {subTab === 'borrow' && pendingBorrowCount > 0 && (
                <span style={{ marginLeft: '6px', background: 'rgba(255,255,255,0.3)', padding: '1px 8px', borderRadius: '999px', fontSize: '11px' }}>
                  {pendingBorrowCount}
                </span>
              )}
            </button>
            <button
              className={`btn btn-sm ${subTab === 'renewal' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSubTab('renewal')}
              style={{ background: subTab === 'renewal' ? undefined : 'transparent', border: 'none' }}
            >
              续借申请
              {subTab === 'renewal' && pendingRenewalCount > 0 && (
                <span style={{ marginLeft: '6px', background: 'rgba(255,255,255,0.3)', padding: '1px 8px', borderRadius: '999px', fontSize: '11px' }}>
                  {pendingRenewalCount}
                </span>
              )}
            </button>
          </div>
        )}
        {tab === 'history' && (
          <div style={{ display: 'flex', gap: '4px', padding: '4px', background: '#f3f4f6', borderRadius: '8px' }}>
            <button
              className={`btn btn-sm ${subTab === 'borrow' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSubTab('borrow')}
              style={{ background: subTab === 'borrow' ? undefined : 'transparent', border: 'none' }}
            >
              借用记录
            </button>
            <button
              className={`btn btn-sm ${subTab === 'renewal' ? 'btn-primary' : 'btn-secondary'}`}
              onClick={() => setSubTab('renewal')}
              style={{ background: subTab === 'renewal' ? undefined : 'transparent', border: 'none' }}
            >
              续借记录
            </button>
          </div>
        )}
      </div>

      {subTab === 'borrow' ? (
        <>
          {list.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">✅</div>
              <p>{tab === 'pending' ? '暂无待处理的借用申请' : '暂无借用记录'}</p>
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
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
                          <span className={`badge ${badge.className}`}>{badge.text}</span>
                          {r.has_pending_renewal && (
                            <span className="badge badge-yellow">续借审批中</span>
                          )}
                          {r.renewal_count && r.renewal_count > 0 && !r.has_pending_renewal && (
                            <span className="badge badge-purple">已续借{r.renewal_count}次</span>
                          )}
                        </div>
                      </td>
                      <td>{formatDate(r.created_at)}</td>
                      <td>
                        <div className="actions">
                          <button className="btn btn-secondary btn-sm" onClick={() => setDetail(r)}>详情</button>
                          {r.status === 'pending' && (
                            <>
                              <button className="btn btn-success btn-sm" onClick={() => approve(r)}>批准</button>
                              <button className="btn btn-danger btn-sm" onClick={() => { setRejectingId(r.id); setRejectingType('borrow'); setRejectReason(''); }}>拒绝</button>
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
        </>
      ) : (
        <>
          {renewalList.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🔄</div>
              <p>{tab === 'pending' ? '暂无待处理的续借申请' : '暂无续借记录'}</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>申请人</th>
                  <th>部门</th>
                  <th>设备</th>
                  <th>续借原因</th>
                  <th>原归还日期</th>
                  <th>申请归还日期</th>
                  <th>状态</th>
                  <th>申请时间</th>
                  <th>操作</th>
                </tr>
              </thead>
              <tbody>
                {renewalList.map((r) => {
                  const badge = getRenewalStatusBadge(r.status);
                  return (
                    <tr key={r.id}>
                      <td>{r.user_name}</td>
                      <td>{r.user_department}</td>
                      <td>{r.equipment_name}</td>
                      <td style={{ maxWidth: '160px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
                      <td>{formatDate(r.original_expected_return_date)}</td>
                      <td style={{ color: '#1d4ed8', fontWeight: 500 }}>
                        {formatDate(r.new_expected_return_date)}
                      </td>
                      <td><span className={`badge ${badge.className}`}>{badge.text}</span></td>
                      <td>{formatDate(r.created_at)}</td>
                      <td>
                        <div className="actions">
                          <button className="btn btn-secondary btn-sm" onClick={() => setRenewalDetail(r)}>详情</button>
                          {r.status === 'pending' && (
                            <>
                              <button className="btn btn-success btn-sm" onClick={() => approveRenewal(r)}>批准</button>
                              <button className="btn btn-danger btn-sm" onClick={() => { setRejectingId(r.id); setRejectingType('renewal'); setRejectReason(''); }}>拒绝</button>
                            </>
                          )}
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </>
      )}

      {rejectingId && (
        <Modal
          title={rejectingType === 'borrow' ? '拒绝借用申请' : '拒绝续借申请'}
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
        <Modal title="申请详情" onClose={() => setDetail(null)} width="560px">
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
              {detail.has_pending_renewal && (
                <span className="badge badge-yellow" style={{ marginLeft: '8px' }}>续借审批中</span>
              )}
              {detail.renewal_count && detail.renewal_count > 0 && (
                <span className="badge badge-purple" style={{ marginLeft: '8px' }}>已续借{detail.renewal_count}次</span>
              )}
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
          {detail.borrowed_at && (
            <div className="detail-row">
              <div className="detail-label">借出时间</div>
              <div className="detail-value">{formatDateTime(detail.borrowed_at)}</div>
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

      {renewalDetail && (
        <Modal title="续借申请详情" onClose={() => setRenewalDetail(null)} width="560px">
          <div className="detail-row">
            <div className="detail-label">申请人</div>
            <div className="detail-value">{renewalDetail.user_name}（{renewalDetail.user_department}）</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备名称</div>
            <div className="detail-value">{renewalDetail.equipment_name}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备分类</div>
            <div className="detail-value">{renewalDetail.equipment_category}</div>
          </div>
          {renewalDetail.serial_number && (
            <div className="detail-row">
              <div className="detail-label">设备编号</div>
              <div className="detail-value">{renewalDetail.serial_number}</div>
            </div>
          )}
          <div className="detail-row">
            <div className="detail-label">原借用用途</div>
            <div className="detail-value">{renewalDetail.original_purpose}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">续借原因</div>
            <div className="detail-value">{renewalDetail.reason}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">借出时间</div>
            <div className="detail-value">{formatDateTime(renewalDetail.borrowed_at)}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">原归还日期</div>
            <div className="detail-value">{formatDate(renewalDetail.original_expected_return_date)}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">申请归还日期</div>
            <div className="detail-value" style={{ color: '#1d4ed8', fontWeight: 500 }}>
              {formatDate(renewalDetail.new_expected_return_date)}
              {renewalDetail.status === 'approved' && '（已生效）'}
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">申请状态</div>
            <div className="detail-value">
              <span className={`badge ${getRenewalStatusBadge(renewalDetail.status).className}`}>
                {getRenewalStatusBadge(renewalDetail.status).text}
              </span>
            </div>
          </div>
          <div className="detail-row">
            <div className="detail-label">申请时间</div>
            <div className="detail-value">{formatDateTime(renewalDetail.created_at)}</div>
          </div>
          {renewalDetail.approver_name && (
            <div className="detail-row">
              <div className="detail-label">审批人</div>
              <div className="detail-value">{renewalDetail.approver_name} · {formatDateTime(renewalDetail.approved_at)}</div>
            </div>
          )}
          {renewalDetail.remarks && (
            <div className="detail-row">
              <div className="detail-label">审批备注</div>
              <div className="detail-value">{renewalDetail.remarks}</div>
            </div>
          )}
        </Modal>
      )}
    </div>
  );
}

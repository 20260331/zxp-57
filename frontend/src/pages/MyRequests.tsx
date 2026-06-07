import { useState, useEffect } from 'react';
import api from '../api';
import { BorrowRecord, RenewalRequest } from '../types';
import { getStatusBadge, getRenewalStatusBadge, formatDate, formatDateTime, todayLocalStr, addDaysLocal, compareDateStr } from '../utils';
import Modal from '../components/Modal';

export default function MyRequests() {
  const [list, setList] = useState<BorrowRecord[]>([]);
  const [renewalList, setRenewalList] = useState<RenewalRequest[]>([]);
  const [status, setStatus] = useState('');
  const [loading, setLoading] = useState(true);
  const [detail, setDetail] = useState<BorrowRecord | null>(null);
  const [renewalDetail, setRenewalDetail] = useState<RenewalRequest | null>(null);

  const [showRenewalModal, setShowRenewalModal] = useState(false);
  const [renewalRecord, setRenewalRecord] = useState<BorrowRecord | null>(null);
  const [renewalReason, setRenewalReason] = useState('');
  const [renewalDate, setRenewalDate] = useState('');
  const [renewalError, setRenewalError] = useState('');
  const [renewalSubmitting, setRenewalSubmitting] = useState(false);

  const [tab, setTab] = useState<'borrow' | 'renewal'>('borrow');

  useEffect(() => {
    loadData();
  }, [status, tab]);

  const loadData = async () => {
    setLoading(true);
    try {
      if (tab === 'borrow') {
        const params: any = { mine: 'true' };
        if (status) params.status = status;
        const res = await api.get('/borrow', { params });
        setList(res.data);
      } else {
        const params: any = { mine: 'true' };
        if (status) params.status = status;
        const res = await api.get('/renewal', { params });
        setRenewalList(res.data);
      }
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

  const cancelRenewal = async (record: RenewalRequest) => {
    if (!confirm('确定取消此续借申请吗？')) return;
    try {
      await api.post(`/renewal/${record.id}/cancel`);
      loadData();
      setRenewalDetail(null);
    } catch (err: any) {
      alert(err.response?.data?.error || '取消失败');
    }
  };

  const openRenewalModal = (record: BorrowRecord) => {
    if (record.is_overdue) {
      alert('该借用已逾期，请先归还设备后再重新申请借用');
      return;
    }
    setRenewalRecord(record);
    setRenewalReason('');
    const today = todayLocalStr();
    const origPlusOne = addDaysLocal(record.expected_return_date, 1);
    const minDate = compareDateStr(today, origPlusOne) > 0 ? today : origPlusOne;
    setRenewalDate(addDaysLocal(minDate, 6));
    setShowRenewalModal(true);
    setRenewalError('');
  };

  const submitRenewal = async () => {
    if (!renewalReason.trim()) {
      setRenewalError('请填写续借原因');
      return;
    }
    if (!renewalDate) {
      setRenewalError('请选择新的预计归还日期');
      return;
    }
    if (!renewalRecord) return;

    const today = todayLocalStr();
    if (compareDateStr(today, renewalRecord.expected_return_date) > 0) {
      setRenewalError('该借用已逾期，请先归还设备后再重新申请借用');
      return;
    }
    if (compareDateStr(renewalDate, today) < 0) {
      setRenewalError('新的归还日期不能早于今天');
      return;
    }
    if (compareDateStr(renewalDate, renewalRecord.expected_return_date) <= 0) {
      setRenewalError('新的归还日期必须晚于当前预计归还日期');
      return;
    }

    setRenewalSubmitting(true);
    setRenewalError('');
    try {
      await api.post('/renewal', {
        borrow_record_id: renewalRecord.id,
        reason: renewalReason,
        new_expected_return_date: renewalDate,
      });
      setShowRenewalModal(false);
      loadData();
    } catch (err: any) {
      setRenewalError(err.response?.data?.error || '提交失败');
    } finally {
      setRenewalSubmitting(false);
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div>加载中...</div>;

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">我的申请</h2>
        <p className="page-subtitle">查看我提交的所有借用申请和续借申请</p>
      </div>

      <div className="toolbar">
        <div style={{ display: 'flex', gap: '4px', padding: '4px', background: '#f3f4f6', borderRadius: '8px' }}>
          <button
            className={`btn btn-sm ${tab === 'borrow' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setTab('borrow'); setStatus(''); }}
            style={{ background: tab === 'borrow' ? undefined : 'transparent', border: 'none' }}
          >
            借用申请
          </button>
          <button
            className={`btn btn-sm ${tab === 'renewal' ? 'btn-primary' : 'btn-secondary'}`}
            onClick={() => { setTab('renewal'); setStatus(''); }}
            style={{ background: tab === 'renewal' ? undefined : 'transparent', border: 'none' }}
          >
            续借申请
          </button>
        </div>
        <div className="toolbar-spacer" />
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">全部状态</option>
          {tab === 'borrow' ? (
            <>
              <option value="pending">待审批</option>
              <option value="approved">已批准</option>
              <option value="borrowed">借用中</option>
              <option value="returned">已归还</option>
              <option value="rejected">已拒绝</option>
              <option value="cancelled">已取消</option>
            </>
          ) : (
            <>
              <option value="pending">待审批</option>
              <option value="approved">已批准</option>
              <option value="rejected">已拒绝</option>
              <option value="cancelled">已取消</option>
            </>
          )}
        </select>
      </div>

      {tab === 'borrow' ? (
        <>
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
                          {r.status === 'borrowed' && !r.is_overdue && !r.has_pending_renewal && (
                            <button className="btn btn-warning btn-sm" onClick={() => openRenewalModal(r)}>申请续借</button>
                          )}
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
        </>
      ) : (
        <>
          {renewalList.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">🔄</div>
              <p>暂无续借申请记录</p>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>设备</th>
                  <th>分类</th>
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
                      <td>{r.equipment_name}</td>
                      <td>{r.equipment_category}</td>
                      <td style={{ maxWidth: '200px', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{r.reason}</td>
                      <td>{formatDate(r.original_expected_return_date)}</td>
                      <td>
                        {r.status === 'approved' ? (
                          <span style={{ color: '#16a34a', fontWeight: 500 }}>{formatDate(r.new_expected_return_date)}</span>
                        ) : formatDate(r.new_expected_return_date)}
                      </td>
                      <td><span className={`badge ${badge.className}`}>{badge.text}</span></td>
                      <td>{formatDate(r.created_at)}</td>
                      <td>
                        <div className="actions">
                          <button className="btn btn-secondary btn-sm" onClick={() => setRenewalDetail(r)}>详情</button>
                          {r.status === 'pending' && (
                            <button className="btn btn-danger btn-sm" onClick={() => cancelRenewal(r)}>取消</button>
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

      {detail && (
        <Modal title="申请详情" onClose={() => setDetail(null)} width="560px">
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
              {detail.has_pending_renewal && (
                <span className="badge badge-yellow" style={{ marginLeft: '8px' }}>续借审批中</span>
              )}
              {detail.renewal_count && detail.renewal_count > 0 && (
                <span className="badge badge-purple" style={{ marginLeft: '8px' }}>已续借{detail.renewal_count}次</span>
              )}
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

      {renewalDetail && (
        <Modal title="续借申请详情" onClose={() => setRenewalDetail(null)} width="560px">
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
            <div className="detail-label">申请时间</div>
            <div className="detail-value">{formatDateTime(renewalDetail.created_at)}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">原归还日期</div>
            <div className="detail-value">{formatDate(renewalDetail.original_expected_return_date)}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">申请归还日期</div>
            <div className="detail-value">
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
          {renewalDetail.approver_name && (
            <div className="detail-row">
              <div className="detail-label">审批人</div>
              <div className="detail-value">{renewalDetail.approver_name}（{formatDateTime(renewalDetail.approved_at)}）</div>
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

      {showRenewalModal && renewalRecord && (
        <Modal
          title="申请续借"
          onClose={() => setShowRenewalModal(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowRenewalModal(false)}>取消</button>
              <button className="btn btn-primary" onClick={submitRenewal} disabled={renewalSubmitting}>
                {renewalSubmitting ? '提交中...' : '提交申请'}
              </button>
            </>
          }
        >
          {renewalError && <div className="alert alert-error">{renewalError}</div>}
          <div className="detail-row">
            <div className="detail-label">设备名称</div>
            <div className="detail-value">{renewalRecord.equipment_name}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备分类</div>
            <div className="detail-value">{renewalRecord.equipment_category}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">当前用途</div>
            <div className="detail-value">{renewalRecord.purpose}</div>
          </div>
          <div className="detail-row" style={{ marginBottom: '16px' }}>
            <div className="detail-label">当前预计归还</div>
            <div className={`detail-value ${renewalRecord.is_overdue ? 'overdue' : renewalRecord.is_soon_expiring ? 'soon-expiring' : ''}`}>
              {formatDate(renewalRecord.expected_return_date)}
              {renewalRecord.is_overdue && '（已逾期）'}
              {renewalRecord.is_soon_expiring && `（还有 ${renewalRecord.days_until_return} 天到期）`}
            </div>
          </div>
          <div className="form-group">
            <label className="form-label required">续借原因</label>
            <textarea
              className="textarea"
              value={renewalReason}
              onChange={(e) => setRenewalReason(e.target.value)}
              placeholder="请说明续借原因，如：项目延期、外出任务未完成等"
            />
          </div>
          <div className="form-group">
            <label className="form-label required">新的预计归还日期</label>
            <input
              type="date"
              className="input form-control"
              value={renewalDate}
              min={(() => {
                const today = todayLocalStr();
                const origPlusOne = addDaysLocal(renewalRecord.expected_return_date, 1);
                return compareDateStr(today, origPlusOne) > 0 ? today : origPlusOne;
              })()}
              onChange={(e) => setRenewalDate(e.target.value)}
            />
          </div>
        </Modal>
      )}
    </div>
  );
}

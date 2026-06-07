import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../AuthContext';
import { StatsOverview, BorrowRecord, RenewalRequest } from '../types';
import { getStatusBadge, getRenewalStatusBadge, formatDate, daysBetween } from '../utils';
import { Link } from 'react-router-dom';

export default function Dashboard() {
  const { isAdmin } = useAuth();
  const [stats, setStats] = useState<StatsOverview | null>(null);
  const [myRecent, setMyRecent] = useState<BorrowRecord[]>([]);
  const [pendingList, setPendingList] = useState<BorrowRecord[]>([]);
  const [pendingRenewalList, setPendingRenewalList] = useState<RenewalRequest[]>([]);
  const [overdueList, setOverdueList] = useState<BorrowRecord[]>([]);
  const [soonList, setSoonList] = useState<BorrowRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadData();
  }, []);

  const loadData = async () => {
    setLoading(true);
    try {
      const [statsRes, myRes] = await Promise.all([
        isAdmin ? api.get('/borrow/stats/overview') : Promise.resolve(null),
        api.get('/borrow', { params: { mine: 'true' } }),
      ]);
      if (statsRes) setStats(statsRes.data);
      setMyRecent(myRes.data.slice(0, 5));

      if (isAdmin) {
        const [pendingRes, pendingRenewalRes, overdueRes, soonRes] = await Promise.all([
          api.get('/borrow', { params: { status: 'pending' } }),
          api.get('/renewal', { params: { status: 'pending' } }),
          api.get('/borrow', { params: { status: 'overdue' } }),
          api.get('/borrow', { params: { status: 'soon' } }),
        ]);
        setPendingList(pendingRes.data);
        setPendingRenewalList(pendingRenewalRes.data);
        setOverdueList(overdueRes.data);
        setSoonList(soonRes.data);
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div>加载中...</div>;

  return (
    <div>
      <div className="page-header">
        <h2 className="page-title">概览</h2>
        <p className="page-subtitle">欢迎回来，查看设备借用情况</p>
      </div>

      {isAdmin && stats && (
        <div className="stats-grid">
          <div className="stat-card">
            <div className="stat-value stat-primary">{stats.total_equipment}</div>
            <div className="stat-label">设备总数</div>
          </div>
          <div className="stat-card">
            <div className="stat-value stat-success">{stats.available_equipment}</div>
            <div className="stat-label">可借用设备</div>
          </div>
          <div className="stat-card">
            <div className="stat-value stat-primary">{stats.active_borrows}</div>
            <div className="stat-label">借用中</div>
          </div>
          <div className="stat-card">
            <div className="stat-value stat-warning">{stats.pending_approvals}</div>
            <div className="stat-label">待审批借用</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#7c3aed' }}>{stats.pending_renewals}</div>
            <div className="stat-label">待审批续借</div>
          </div>
          <div className="stat-card">
            <div className="stat-value stat-danger">{stats.overdue_count}</div>
            <div className="stat-label">逾期未还</div>
          </div>
          <div className="stat-card">
            <div className="stat-value" style={{ color: '#c2410c' }}>{stats.soon_expiring_count}</div>
            <div className="stat-label">即将到期</div>
          </div>
        </div>
      )}

      <div style={{ display: 'grid', gridTemplateColumns: isAdmin ? '1fr 1fr' : '1fr', gap: '20px' }}>
        <div className="card">
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
            <h3 style={{ fontSize: '16px', fontWeight: 600 }}>我的最近申请</h3>
            <Link to="/my-requests" style={{ fontSize: '13px', color: '#2563eb', textDecoration: 'none' }}>查看全部 →</Link>
          </div>
          {myRecent.length === 0 ? (
            <div className="empty-state">
              <div className="empty-icon">📋</div>
              <p>暂无申请记录</p>
              <Link to="/equipment" style={{ marginTop: '12px', display: 'inline-block' }}>
                <button className="btn btn-primary btn-sm">去借用设备</button>
              </Link>
            </div>
          ) : (
            <table className="table">
              <thead>
                <tr>
                  <th>设备</th>
                  <th>状态</th>
                  <th>预计归还</th>
                  <th>申请时间</th>
                </tr>
              </thead>
              <tbody>
                {myRecent.map((r) => {
                  const badge = getStatusBadge(r.status, r.is_overdue, r.is_soon_expiring);
                  return (
                    <tr key={r.id} style={r.is_soon_expiring ? { background: '#fffbeb' } : undefined}>
                      <td>{r.equipment_name}</td>
                      <td>
                        <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                          <span className={`badge ${badge.className}`}>{badge.text}</span>
                          {r.has_pending_renewal && (
                            <span className="badge badge-yellow" style={{ fontSize: '10px', padding: '1px 6px' }}>续借审批中</span>
                          )}
                        </div>
                      </td>
                      <td>{r.is_overdue ? (
                        <span style={{ color: '#dc2626', fontWeight: 600 }}>
                          {formatDate(r.expected_return_date)}（逾期{daysBetween(r.expected_return_date, new Date().toISOString())}天）
                        </span>
                      ) : r.is_soon_expiring ? (
                        <span style={{ color: '#c2410c', fontWeight: 600 }}>
                          {formatDate(r.expected_return_date)}（{r.days_until_return === 0 ? '今日到期' : `${r.days_until_return}天后到期`}）
                        </span>
                      ) : formatDate(r.expected_return_date)}</td>
                      <td>{formatDate(r.created_at)}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          )}
        </div>

        {isAdmin && (
          <div>
            <div className="card" style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 600 }}>
                  待审批借用 ({pendingList.length})
                  {pendingRenewalList.length > 0 && (
                    <span className="badge badge-purple" style={{ marginLeft: '8px' }}>续借 {pendingRenewalList.length}</span>
                  )}
                </h3>
                <Link to="/approvals" style={{ fontSize: '13px', color: '#2563eb', textDecoration: 'none' }}>去审批 →</Link>
              </div>
              {pendingList.length === 0 && pendingRenewalList.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px' }}>
                  <div className="empty-icon" style={{ fontSize: '32px' }}>✅</div>
                  <p>暂无待审批申请</p>
                </div>
              ) : (
                <div>
                  {pendingList.length > 0 && (
                    <div style={{ marginBottom: '12px' }}>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '6px' }}>借用申请</div>
                      <table className="table">
                        <thead>
                          <tr>
                            <th>申请人</th>
                            <th>设备</th>
                            <th>申请时间</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pendingList.slice(0, 3).map((r) => (
                            <tr key={r.id}>
                              <td>{r.user_name}（{r.user_department}）</td>
                              <td>{r.equipment_name}</td>
                              <td>{formatDate(r.created_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                  {pendingRenewalList.length > 0 && (
                    <div>
                      <div style={{ fontSize: '12px', color: '#6b7280', marginBottom: '6px' }}>续借申请</div>
                      <table className="table">
                        <thead>
                          <tr>
                            <th>申请人</th>
                            <th>设备</th>
                            <th>新归还日期</th>
                            <th>申请时间</th>
                          </tr>
                        </thead>
                        <tbody>
                          {pendingRenewalList.slice(0, 3).map((r) => (
                            <tr key={r.id}>
                              <td>{r.user_name}（{r.user_department}）</td>
                              <td>{r.equipment_name}</td>
                              <td style={{ color: '#1d4ed8', fontWeight: 500 }}>{formatDate(r.new_expected_return_date)}</td>
                              <td>{formatDate(r.created_at)}</td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}
            </div>

            <div className="card" style={{ marginBottom: '20px' }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#c2410c' }}>即将到期 ({soonList.length})</h3>
                <Link to="/track" style={{ fontSize: '13px', color: '#2563eb', textDecoration: 'none' }}>追踪详情 →</Link>
              </div>
              {soonList.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px' }}>
                  <div className="empty-icon" style={{ fontSize: '32px' }}>✅</div>
                  <p>没有即将到期的设备</p>
                </div>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>借用人</th>
                      <th>设备</th>
                      <th>剩余天数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {soonList.slice(0, 5).map((r) => (
                      <tr key={r.id} style={{ background: '#fffbeb' }}>
                        <td>{r.user_name}（{r.user_department}）</td>
                        <td>{r.equipment_name}</td>
                        <td style={{ color: '#c2410c', fontWeight: 600 }}>
                          {r.days_until_return === 0 ? '今日到期' : `${r.days_until_return}天`}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>

            <div className="card">
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '16px' }}>
                <h3 style={{ fontSize: '16px', fontWeight: 600, color: '#dc2626' }}>逾期未还 ({overdueList.length})</h3>
                <Link to="/track" style={{ fontSize: '13px', color: '#2563eb', textDecoration: 'none' }}>追踪详情 →</Link>
              </div>
              {overdueList.length === 0 ? (
                <div className="empty-state" style={{ padding: '24px' }}>
                  <div className="empty-icon" style={{ fontSize: '32px' }}>🎉</div>
                  <p>没有逾期设备</p>
                </div>
              ) : (
                <table className="table">
                  <thead>
                    <tr>
                      <th>借用人</th>
                      <th>设备</th>
                      <th>逾期天数</th>
                    </tr>
                  </thead>
                  <tbody>
                    {overdueList.slice(0, 5).map((r) => (
                      <tr key={r.id}>
                        <td>{r.user_name}（{r.user_department}）</td>
                        <td>{r.equipment_name}</td>
                        <td style={{ color: '#dc2626', fontWeight: 600 }}>
                          {daysBetween(r.expected_return_date, new Date().toISOString())}天
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              )}
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

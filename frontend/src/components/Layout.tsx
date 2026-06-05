import { Outlet, NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../AuthContext';

export default function Layout() {
  const { user, logout, isAdmin } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <div className="app-container">
      <aside className="sidebar" style={{ position: 'relative', minHeight: '100vh' }}>
        <div className="sidebar-brand">
          <h1>📦 设备借管</h1>
          <p>公共设备借用登记平台</p>
        </div>
        <nav>
          <ul className="nav-menu">
            <li className="nav-item">
              <NavLink to="/dashboard" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
                <span className="nav-icon">📊</span>
                <span>概览</span>
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/equipment" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
                <span className="nav-icon">💻</span>
                <span>设备列表</span>
              </NavLink>
            </li>
            <li className="nav-item">
              <NavLink to="/my-requests" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
                <span className="nav-icon">📋</span>
                <span>我的申请</span>
              </NavLink>
            </li>
            {isAdmin && (
              <>
                <li className="nav-item">
                  <NavLink to="/approvals" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
                    <span className="nav-icon">✅</span>
                    <span>审批管理</span>
                  </NavLink>
                </li>
                <li className="nav-item">
                  <NavLink to="/track" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
                    <span className="nav-icon">⚠️</span>
                    <span>逾期追踪</span>
                  </NavLink>
                </li>
                <li className="nav-item">
                  <NavLink to="/records" className={({ isActive }) => 'nav-link' + (isActive ? ' active' : '')}>
                    <span className="nav-icon">📚</span>
                    <span>借用历史</span>
                  </NavLink>
                </li>
              </>
            )}
          </ul>
        </nav>
        <div className="sidebar-footer">
          <div className="user-info">
            <div className="user-avatar">{user?.name?.[0] || '?'}</div>
            <div>
              <div className="user-name">{user?.name}</div>
              <div className="user-role">{user?.role === 'admin' ? '管理员' : '普通用户'} · {user?.department}</div>
            </div>
          </div>
          <button className="btn-logout" onClick={handleLogout}>退出登录</button>
        </div>
      </aside>
      <main className="main-content">
        <Outlet />
      </main>
    </div>
  );
}

import { useState, useEffect } from 'react';
import api from '../api';
import { useAuth } from '../AuthContext';
import { Equipment } from '../types';
import { getEquipmentStatusBadge, formatDate } from '../utils';
import Modal from '../components/Modal';

export default function EquipmentPage() {
  const { isAdmin } = useAuth();
  const [list, setList] = useState<Equipment[]>([]);
  const [categories, setCategories] = useState<string[]>([]);
  const [category, setCategory] = useState('');
  const [status, setStatus] = useState('');
  const [keyword, setKeyword] = useState('');
  const [loading, setLoading] = useState(true);

  const [showBorrowModal, setShowBorrowModal] = useState(false);
  const [selectedEquip, setSelectedEquip] = useState<Equipment | null>(null);
  const [borrowPurpose, setBorrowPurpose] = useState('');
  const [borrowDate, setBorrowDate] = useState('');

  const [showEquipModal, setShowEquipModal] = useState(false);
  const [editingEquip, setEditingEquip] = useState<Equipment | null>(null);
  const [equipForm, setEquipForm] = useState({ name: '', category: '', model: '', serial_number: '', description: '', location: '' });

  const [error, setError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    loadData();
    loadCategories();
  }, [category, status, keyword]);

  const loadData = async () => {
    setLoading(true);
    try {
      const params: any = {};
      if (category) params.category = category;
      if (status) params.status = status;
      if (keyword) params.keyword = keyword;
      const res = await api.get('/equipment', { params });
      setList(res.data);
    } finally {
      setLoading(false);
    }
  };

  const loadCategories = async () => {
    const res = await api.get('/equipment/categories');
    setCategories(res.data);
  };

  const openBorrowModal = (equip: Equipment) => {
    setSelectedEquip(equip);
    setBorrowPurpose('');
    const d = new Date();
    d.setDate(d.getDate() + 7);
    setBorrowDate(d.toISOString().split('T')[0]);
    setShowBorrowModal(true);
    setError('');
  };

  const submitBorrow = async () => {
    if (!borrowPurpose.trim()) {
      setError('请填写借用用途');
      return;
    }
    if (!borrowDate) {
      setError('请选择预计归还日期');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      await api.post('/borrow', {
        equipment_id: selectedEquip!.id,
        purpose: borrowPurpose,
        expected_return_date: borrowDate,
      });
      setShowBorrowModal(false);
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.error || '提交失败');
    } finally {
      setSubmitting(false);
    }
  };

  const openAddEquip = () => {
    setEditingEquip(null);
    setEquipForm({ name: '', category: '', model: '', serial_number: '', description: '', location: '' });
    setShowEquipModal(true);
    setError('');
  };

  const openEditEquip = (equip: Equipment) => {
    setEditingEquip(equip);
    setEquipForm({
      name: equip.name,
      category: equip.category,
      model: equip.model || '',
      serial_number: equip.serial_number || '',
      description: equip.description || '',
      location: equip.location || '',
    });
    setShowEquipModal(true);
    setError('');
  };

  const submitEquip = async () => {
    if (!equipForm.name.trim() || !equipForm.category.trim()) {
      setError('请填写设备名称和分类');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      if (editingEquip) {
        await api.put(`/equipment/${editingEquip.id}`, equipForm);
      } else {
        await api.post('/equipment', equipForm);
      }
      setShowEquipModal(false);
      loadCategories();
      loadData();
    } catch (err: any) {
      setError(err.response?.data?.error || '保存失败');
    } finally {
      setSubmitting(false);
    }
  };

  const deleteEquip = async (equip: Equipment) => {
    if (!confirm(`确定删除设备「${equip.name}」吗？`)) return;
    try {
      await api.delete(`/equipment/${equip.id}`);
      loadData();
    } catch (err: any) {
      alert(err.response?.data?.error || '删除失败');
    }
  };

  if (loading) return <div className="loading"><div className="spinner"></div>加载中...</div>;

  return (
    <div>
      <div className="page-header" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'flex-end' }}>
        <div>
          <h2 className="page-title">设备列表</h2>
          <p className="page-subtitle">共 {list.length} 台设备</p>
        </div>
        {isAdmin && (
          <button className="btn btn-primary" onClick={openAddEquip}>
            <span>➕</span>
            <span>新增设备</span>
          </button>
        )}
      </div>

      <div className="toolbar">
        <input
          className="input"
          placeholder="搜索设备名称、型号..."
          value={keyword}
          onChange={(e) => setKeyword(e.target.value)}
        />
        <select className="select" value={category} onChange={(e) => setCategory(e.target.value)}>
          <option value="">全部分类</option>
          {categories.map((c) => <option key={c} value={c}>{c}</option>)}
        </select>
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">全部状态</option>
          <option value="available">可借用</option>
          <option value="in_use">使用中</option>
          <option value="reserved">已预留</option>
          <option value="maintenance">维护中</option>
        </select>
      </div>

      {list.length === 0 ? (
        <div className="empty-state">
          <div className="empty-icon">💻</div>
          <p>暂无符合条件的设备</p>
        </div>
      ) : (
        <div className="equipment-grid">
          {list.map((equip) => {
            const statusBadge = getEquipmentStatusBadge(equip.status);
            const canBorrow = equip.status === 'available';
            return (
              <div key={equip.id} className="equipment-card">
                <div className="equipment-header">
                  <div>
                  <div className="equipment-name">{equip.name}</div>
                  <div className="equipment-category">{equip.category}</div>
                  </div>
                  <span className={`badge ${statusBadge.className}`}>{statusBadge.text}</span>
                </div>
                <div className="equipment-info">
                  {equip.model && <div><span>型号：</span>{equip.model}</div>}
                  {equip.serial_number && <div><span>编号：</span>{equip.serial_number}</div>}
                  {equip.location && <div><span>位置：</span>{equip.location}</div>}
                  {equip.description && <div style={{ marginTop: '8px', color: '#6b7280' }}>{equip.description}</div>}
                </div>
                <div className="equipment-actions">
                  {canBorrow && (
                    <button className="btn btn-primary btn-sm" style={{ flex: 1 }} onClick={() => openBorrowModal(equip)}>
                      申请借用
                    </button>
                  )}
                  {!canBorrow && <div style={{ flex: 1, fontSize: '13px', color: '#6b7280', textAlign: 'center', padding: '4px 0' }}>
                    {equip.status === 'in_use' ? '使用中' : equip.status === 'reserved' ? '已被预留' : '维护中'}
                  </div>}
                  {isAdmin && (
                    <>
                      <button className="btn btn-secondary btn-sm" onClick={() => openEditEquip(equip)}>编辑</button>
                      <button className="btn btn-secondary btn-sm" onClick={() => deleteEquip(equip)}>删除</button>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {showBorrowModal && selectedEquip && (
        <Modal
          title="申请借用设备"
          onClose={() => setShowBorrowModal(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowBorrowModal(false)}>取消</button>
              <button className="btn btn-primary" onClick={submitBorrow} disabled={submitting}>
                {submitting ? '提交中...' : '提交申请'}
              </button>
            </>
          }
        >
          {error && <div className="alert alert-error">{error}</div>}
          <div className="detail-row">
            <div className="detail-label">设备名称</div>
            <div className="detail-value">{selectedEquip.name}</div>
          </div>
          <div className="detail-row">
            <div className="detail-label">设备分类</div>
            <div className="detail-value">{selectedEquip.category}</div>
          </div>
          <div className="detail-row" style={{ marginBottom: '16px' }}>
            <div className="detail-label">存放位置</div>
            <div className="detail-value">{selectedEquip.location || '-'}</div>
          </div>
          <div className="form-group">
            <label className="form-label required">借用用途</label>
            <textarea
              className="textarea"
              value={borrowPurpose}
              onChange={(e) => setBorrowPurpose(e.target.value)}
              placeholder="请说明借用用途，如：客户演示、外出会议等"
            />
          </div>
          <div className="form-group">
            <label className="form-label required">预计归还日期</label>
            <input
              type="date"
              className="input form-control"
              value={borrowDate}
              min={new Date().toISOString().split('T')[0]}
              onChange={(e) => setBorrowDate(e.target.value)}
            />
          </div>
        </Modal>
      )}

      {showEquipModal && (
        <Modal
          title={editingEquip ? '编辑设备' : '新增设备'}
          onClose={() => setShowEquipModal(false)}
          footer={
            <>
              <button className="btn btn-secondary" onClick={() => setShowEquipModal(false)}>取消</button>
              <button className="btn btn-primary" onClick={submitEquip} disabled={submitting}>
                {submitting ? '保存中...' : '保存'}
              </button>
            </>
          }
        >
          {error && <div className="alert alert-error">{error}</div>}
          <div className="form-group">
            <label className="form-label required">设备名称</label>
            <input className="input form-control" value={equipForm.name} onChange={(e) => setEquipForm({ ...equipForm, name: e.target.value })} placeholder="如：ThinkPad X1 Carbon" />
          </div>
          <div className="form-group">
            <label className="form-label required">设备分类</label>
            <input className="input form-control" value={equipForm.category} onChange={(e) => setEquipForm({ ...equipForm, category: e.target.value })} placeholder="如：笔记本电脑、投影仪" list="categories" />
            <datalist id="categories">
              {categories.map((c) => <option key={c} value={c} />)}
            </datalist>
          </div>
          <div className="form-group">
            <label className="form-label">型号</label>
            <input className="input form-control" value={equipForm.model} onChange={(e) => setEquipForm({ ...equipForm, model: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">序列号</label>
            <input className="input form-control" value={equipForm.serial_number} onChange={(e) => setEquipForm({ ...equipForm, serial_number: e.target.value })} />
          </div>
          <div className="form-group">
            <label className="form-label">存放位置</label>
            <input className="input form-control" value={equipForm.location} onChange={(e) => setEquipForm({ ...equipForm, location: e.target.value })} placeholder="如：3楼设备柜" />
          </div>
          <div className="form-group">
            <label className="form-label">设备描述</label>
            <textarea className="textarea" value={equipForm.description} onChange={(e) => setEquipForm({ ...equipForm, description: e.target.value })} placeholder="设备配置、备注信息等" />
          </div>
        </Modal>
      )}
    </div>
  );
}

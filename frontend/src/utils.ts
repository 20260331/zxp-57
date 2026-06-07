import { BorrowStatus, RenewalStatus } from './types';

export function getStatusBadge(status: BorrowStatus, isOverdue?: boolean, isSoonExpiring?: boolean): { text: string; className: string } {
  if (isOverdue && status === 'borrowed') {
    return { text: '已逾期', className: 'badge-red' };
  }
  if (isSoonExpiring && status === 'borrowed') {
    return { text: '即将到期', className: 'badge-orange' };
  }
  const map: Record<BorrowStatus, { text: string; className: string }> = {
    pending: { text: '待审批', className: 'badge-yellow' },
    approved: { text: '已批准', className: 'badge-blue' },
    borrowed: { text: '借用中', className: 'badge-green' },
    returned: { text: '已归还', className: 'badge-gray' },
    rejected: { text: '已拒绝', className: 'badge-red' },
    cancelled: { text: '已取消', className: 'badge-gray' },
  };
  return map[status];
}

export function getRenewalStatusBadge(status: RenewalStatus): { text: string; className: string } {
  const map: Record<RenewalStatus, { text: string; className: string }> = {
    pending: { text: '续借待审批', className: 'badge-yellow' },
    approved: { text: '续借已批准', className: 'badge-green' },
    rejected: { text: '续借已拒绝', className: 'badge-red' },
    cancelled: { text: '续借已取消', className: 'badge-gray' },
  };
  return map[status];
}

export function getEquipmentStatusBadge(status: string): { text: string; className: string } {
  const map: Record<string, { text: string; className: string }> = {
    available: { text: '可借用', className: 'badge-green' },
    in_use: { text: '使用中', className: 'badge-blue' },
    reserved: { text: '已预留', className: 'badge-yellow' },
    maintenance: { text: '维护中', className: 'badge-gray' },
  };
  return map[status] || { text: status, className: 'badge-gray' };
}

export function pad2(n: number): string {
  return n < 10 ? `0${n}` : `${n}`;
}

export function toLocalDateStr(d: Date): string {
  return `${d.getFullYear()}-${pad2(d.getMonth() + 1)}-${pad2(d.getDate())}`;
}

export function parseLocalDate(dateStr: string): Date {
  const [y, m, d] = dateStr.split('-').map(Number);
  return new Date(y, (m || 1) - 1, d || 1);
}

export function addDaysLocal(dateStr: string, days: number): string {
  const d = parseLocalDate(dateStr);
  d.setDate(d.getDate() + days);
  return toLocalDateStr(d);
}

export function todayLocalStr(): string {
  return toLocalDateStr(new Date());
}

export function compareDateStr(a: string, b: string): number {
  const da = parseLocalDate(a);
  const db = parseLocalDate(b);
  da.setHours(0, 0, 0, 0);
  db.setHours(0, 0, 0, 0);
  if (da.getTime() === db.getTime()) return 0;
  return da < db ? -1 : 1;
}

export function formatDate(dateStr: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleDateString('zh-CN');
}

export function formatDateTime(dateStr: string | null): string {
  if (!dateStr) return '-';
  const d = new Date(dateStr);
  if (isNaN(d.getTime())) return dateStr;
  return d.toLocaleString('zh-CN');
}

export function daysBetween(from: string, to: string): number {
  const f = new Date(from);
  const t = new Date(to);
  f.setHours(0, 0, 0, 0);
  t.setHours(0, 0, 0, 0);
  return Math.ceil((t.getTime() - f.getTime()) / (1000 * 60 * 60 * 24));
}

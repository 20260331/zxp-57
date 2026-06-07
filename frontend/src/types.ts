export interface User {
  id: number;
  username: string;
  name: string;
  department: string;
  role: 'admin' | 'user';
  created_at: string;
}

export interface Equipment {
  id: number;
  name: string;
  category: string;
  model: string | null;
  serial_number: string | null;
  status: 'available' | 'in_use' | 'reserved' | 'maintenance';
  description: string | null;
  location: string | null;
  created_at: string;
}

export type BorrowStatus = 'pending' | 'approved' | 'borrowed' | 'returned' | 'rejected' | 'cancelled';

export interface BorrowRecord {
  id: number;
  equipment_id: number;
  user_id: number;
  purpose: string;
  expected_return_date: string;
  actual_return_date: string | null;
  status: BorrowStatus;
  approved_by: number | null;
  approved_at: string | null;
  borrowed_at: string | null;
  returned_at: string | null;
  remarks: string | null;
  created_at: string;
  equipment_name: string;
  equipment_category: string;
  equipment_model: string | null;
  serial_number: string | null;
  user_name: string;
  user_department: string;
  username: string;
  approver_name: string | null;
  is_overdue: boolean;
  is_soon_expiring: boolean;
  days_until_return: number | null;
}

export interface StatsOverview {
  total_equipment: number;
  available_equipment: number;
  in_use_equipment: number;
  pending_approvals: number;
  overdue_count: number;
  active_borrows: number;
  soon_expiring_count: number;
}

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
export type RenewalStatus = 'pending' | 'approved' | 'rejected' | 'cancelled';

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
  has_pending_renewal?: boolean;
  renewal_count?: number;
  renewals?: RenewalRequest[];
}

export interface RenewalRequest {
  id: number;
  borrow_record_id: number;
  equipment_id: number;
  user_id: number;
  reason: string;
  original_expected_return_date: string;
  new_expected_return_date: string;
  status: RenewalStatus;
  approved_by: number | null;
  approved_at: string | null;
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
  original_purpose: string;
  borrowed_at: string | null;
  is_overdue: boolean;
  is_soon_expiring: boolean;
  days_until_return: number | null;
}

export interface StatsOverview {
  total_equipment: number;
  available_equipment: number;
  in_use_equipment: number;
  pending_approvals: number;
  pending_renewals: number;
  overdue_count: number;
  active_borrows: number;
  soon_expiring_count: number;
}

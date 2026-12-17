export interface StaffUserItem {
  id: number;
  fullName: string;
  username: string;
  email: string;
  roleId: number;
  roleName: string;
  roleDisplayName: string;
  isActive: boolean;
  lastLoginAt: string | null;
  createdAt: string;
}

export interface UserListResponse {
  items: StaffUserItem[];
  summary: {
    totalUsers: number;
    activeUsers: number;
    inactiveUsers: number;
  };
}

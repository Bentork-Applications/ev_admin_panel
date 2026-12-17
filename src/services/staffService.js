import { apiClient } from "./apiClient";
import { getAuthenticatedUserRole, isAdminRole } from "../utils/jwtUtils";

export const staffService = {
  getAllStaff: async () => {
    const role = getAuthenticatedUserRole();
    if (role && !isAdminRole(role)) {
      return [];
    }
    try {
      return await apiClient.get("/admin/alladmin");
    } catch (err) {
      if (err?.status === 403) {
        return [];
      }
      throw err;
    }
  },

  getCrmStaff: async (params = {}) => {
    const qs = new URLSearchParams();
    if (params.role) qs.append("role", String(params.role));
    if (params.search) qs.append("search", String(params.search));
    const query = qs.toString() ? `?${qs.toString()}` : "";
    const res = await apiClient.get(`/crm/staff${query}`);
    return Array.isArray(res) ? res : Array.isArray(res?.content) ? res.content : Array.isArray(res?.data) ? res.data : [];
  },

  updateStaffRole: async (staffId, newRole) => {
    return await apiClient.put("/admin/update-role", { adminId: staffId, role: newRole });
  },

  registerStaff: async (staffData) => {
    return await apiClient.post("/admin/signup", staffData);
  },

  getStaffCount: async () => {
    return await apiClient.get("/admin/staff-count");
  }
};

import { apiClient } from "./apiClient";

export const staffService = {
  getAllStaff: async () => {
    return await apiClient.get("/admin/alladmin");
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

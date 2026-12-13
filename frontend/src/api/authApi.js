import { apiClient } from './client';

export const authApi = {
  /**
   * لاگین ادمین از طریق بک‌اند با بررسی رمز هش شده Bcrypt و ریت‌لیمیت
   * @param {string} username
   * @param {string} password
   */
  async login(username, password) {
    return apiClient.post('/api/v1/auth/login', { username, password });
  },

  /**
   * دریافت لیست تمام نشست‌های فعال این ادمین
   */
  async getSessions() {
    return apiClient.get('/api/v1/auth/sessions');
  },

  /**
   * ابطال و بیرون انداختن یک نشست خاص با شناسه
   * @param {string} sessionId
   */
  async revokeSession(sessionId) {
    return apiClient.post(`/api/v1/auth/sessions/${sessionId}/revoke`, {});
  },

  /**
   * بیرون انداختن و ابطال تمام نشست‌های دیگر به جز نشست فعلی
   */
  async terminateOtherSessions() {
    return apiClient.post('/api/v1/auth/sessions/terminate-others', {});
  },

  /**
   * خروج از نشست فعلی در سرور
   */
  async logout() {
    return apiClient.post('/api/v1/auth/logout', {}).catch(() => null);
  }
};

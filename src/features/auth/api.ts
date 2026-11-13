import { api } from '@/lib/apiClient';
import type {
  AuthResult,
  ChangePasswordBody,
  ForgotPasswordBody,
  LoginBody,
  RegisterBody,
  ResetPasswordBody,
  Success,
  UpdateMeBody,
  User,
} from '@/types/api';

export const authApi = {
  register: (body: RegisterBody) => api.post<AuthResult>('/auth/register', body),
  login: (body: LoginBody) => api.post<AuthResult>('/auth/login', body),
  logout: (refreshToken: string) => api.post<Success>('/auth/logout', { refreshToken }),
  forgotPassword: (body: ForgotPasswordBody) => api.post<Success>('/auth/forgot-password', body),
  resetPassword: (body: ResetPasswordBody) => api.post<Success>('/auth/reset-password', body),
  me: () => api.get<User>('/auth/me'),
  updateMe: (body: UpdateMeBody) => api.patch<User>('/auth/me', body),
  changePassword: (body: ChangePasswordBody) => api.post<Success>('/auth/change-password', body),
};

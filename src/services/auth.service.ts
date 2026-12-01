import api from '@/api/axios'

export interface AuthUser {
  name: string
  email: string
  role: 'admin' | 'user'
}

export const signinApi = async (data: { email: string; password: string }): Promise<AuthUser> => {
  const res = await api.post('/auth/signin', data)
  return res.data.user
}

export const logoutApi = async () => {
  await api.post('/auth/logout')
}

/** Returns the signed-in user; rejects with 401 when the session is gone. */
export const meApi = async (): Promise<AuthUser> => {
  const res = await api.get('/auth/me')
  return res.data.user
}

export const changePasswordApi = async (data: { current: string; new: string }) => {
  const res = await api.post('/auth/change-password', {
    currentPassword: data.current,
    newPassword: data.new,
  })
  return res.data
}

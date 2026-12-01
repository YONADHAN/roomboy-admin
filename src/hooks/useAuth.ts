import { useEffect } from 'react'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { signinApi, logoutApi, meApi } from '@/services/auth.service'
import { useDispatch } from 'react-redux'
import { setUser, clearUser } from '@/store/auth.slice'
import toast from 'react-hot-toast'
import { getErrorMessage } from '@/api/errors'

export const useLogout = () => {
  const dispatch = useDispatch()
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: logoutApi,
    onError: (error) => {
      console.error('Logout request failed', error)
    },
    // Always clear client state, even if the server call failed.
    onSettled: () => {
      dispatch(clearUser())
      queryClient.clear()
    },
  })
}

export const useSignin = () => {
  const dispatch = useDispatch()

  return useMutation({
    mutationFn: signinApi,
    onSuccess: (user) => {
      dispatch(setUser(user))
      toast.success('Signed in successfully')
    },
    onError: (error: unknown) => {
      toast.error(getErrorMessage(error, 'Invalid email or password'))
    },
  })
}

/**
 * Confirms the persisted session with the server once per page load and keeps the
 * stored user in sync. A 401 is handled by the axios interceptor (refresh or sign-out).
 */
export const useSessionCheck = () => {
  const dispatch = useDispatch()
  const { data } = useQuery({
    queryKey: ['auth', 'me'],
    queryFn: meApi,
    staleTime: 5 * 60 * 1000,
    retry: false,
  })

  useEffect(() => {
    if (data) dispatch(setUser(data))
  }, [data, dispatch])
}

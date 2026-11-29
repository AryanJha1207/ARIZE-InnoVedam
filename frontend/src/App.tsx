import { RouterProvider } from 'react-router'
import { SWRConfig } from 'swr'
import { ToastProvider } from '@/components/common'
import { UserProvider } from '@/state/user'
import { router } from './router'
import { ApiError } from '@/api/client'

export function App() {
  return (
    <SWRConfig
      value={{
        dedupingInterval: 2000,
        revalidateOnFocus: true,
        errorRetryCount: 2,
        keepPreviousData: true,
        shouldRetryOnError: (err) => {
          if (err instanceof ApiError) {
            // Do not retry 4xx errors
            if (err.status >= 400 && err.status < 500) {
              return false
            }
          }
          return true
        },
        onError: (err) => {
          if (err instanceof ApiError) {
            window.dispatchEvent(new CustomEvent('ripple:api-error', {
              detail: { status: err.status, code: err.code, message: err.message },
            }))
            if (err.status === 401) {
              // Logout and redirect to login
              window.dispatchEvent(new Event('ripple:logout'))
              window.location.assign('/login')
            }
          }
        },
      }}
    >
      <UserProvider>
        <ToastProvider>
          <RouterProvider router={router} />
        </ToastProvider>
      </UserProvider>
    </SWRConfig>
  )
}
export default App

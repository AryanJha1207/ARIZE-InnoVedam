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
        revalidateOnFocus: false,
        errorRetryCount: 2,
        shouldRetryOnError: (err) => {
          if (err instanceof ApiError) {
            // Do not retry 401 unauthenticated, 403 forbidden, 404 not_found
            if ([401, 403, 404].includes(err.status)) {
              return false
            }
          }
          return true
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

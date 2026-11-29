import { setMockMode } from '@/api/client'

// Unit tests should never make live API calls or invoke destructive endpoints.
setMockMode(true)

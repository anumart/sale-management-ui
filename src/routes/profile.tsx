import { createFileRoute } from '@tanstack/react-router'
import { ProfilePage } from '@/features/auth/ProfilePage'

export const Route = createFileRoute('/profile')({ component: ProfilePage })

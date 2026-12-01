import { createFileRoute } from '@tanstack/react-router'
import { UsersPage } from '@/features/users/UsersPage'

export const Route = createFileRoute('/admin/_sections/users')({ component: UsersPage })

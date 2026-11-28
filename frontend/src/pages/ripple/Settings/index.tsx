import React from 'react'
import {
  Settings2,
  User,
  Bell,
  Palette,
  Globe,
  Key,
} from 'lucide-react'
import { PlaceholderPage } from '../shared/PlaceholderPage'

const Settings: React.FC = () => (
  <PlaceholderPage
    icon={Settings2}
    title="Settings"
    description="Configure your workspace, personal preferences, notification behaviour, integrations, and security settings. Administrators can manage organisation-wide platform configuration."
    accentColor="brand"
    features={[
      { icon: User, title: 'Profile Settings', description: 'Update your display name, job title, contact details, avatar, and timezone preferences.' },
      { icon: Bell, title: 'Notification Preferences', description: 'Control which events trigger notifications, preferred delivery channel, and digest frequency.' },
      { icon: Palette, title: 'Appearance', description: 'Choose between light and dark mode, adjust density settings, and customise accent colour.' },
      { icon: Globe, title: 'Workspace Settings', description: 'Organisation name, logo, timezone, and regional settings. Admin-only section.' },
      { icon: Key, title: 'Security & Sessions', description: 'Manage active sessions, API keys, two-factor authentication, and security audit log.' },
      { icon: Settings2, title: 'Integrations', description: 'Connect RIPPLE to Slack, Microsoft Teams, Jira, and other enterprise tools for notifications and sync.' },
    ]}
  />
)

export default Settings

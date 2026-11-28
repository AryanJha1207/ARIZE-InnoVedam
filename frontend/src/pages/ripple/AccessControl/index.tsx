import React from 'react'
import {
  ShieldCheck,
  Lock,
  Users,
  Eye,
  Key,
  ClipboardList,
} from 'lucide-react'
import { PlaceholderPage } from '../shared/PlaceholderPage'

const AccessControl: React.FC = () => (
  <PlaceholderPage
    icon={ShieldCheck}
    title="Role-Based Access Control"
    description="Define who can see, create, approve, or manage decisions across the organisation. Control information disclosure with granular permissions and confidentiality management."
    accentColor="violet"
    features={[
      { icon: Lock, title: 'Role Management', description: 'Create and configure roles (Executive, Manager, Analyst, Employee) with specific permission sets.' },
      { icon: Users, title: 'User Role Assignment', description: 'Assign roles to employees individually or by team. Support multi-role assignments for cross-functional staff.' },
      { icon: Eye, title: 'Confidentiality Tiers', description: 'Define clearance levels (Public, Internal, Confidential, Restricted) controlling information access.' },
      { icon: Key, title: 'Decision Permissions', description: 'Granular permissions: who can create, review, approve, view, or comment on specific decision types.' },
      { icon: ClipboardList, title: 'Permission Audit', description: 'Detailed log of permission changes with timestamps, actors, and justifications for compliance.' },
      { icon: ShieldCheck, title: 'Access Review', description: 'Scheduled access review workflows ensuring permissions remain appropriate as roles evolve.' },
    ]}
  />
)

export default AccessControl

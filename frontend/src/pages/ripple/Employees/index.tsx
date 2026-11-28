import React from 'react'
import {
  Users,
  UserPlus,
  Network,
  Search,
  ShieldCheck,
  BarChart2,
} from 'lucide-react'
import { PlaceholderPage } from '../shared/PlaceholderPage'

const Employees: React.FC = () => (
  <PlaceholderPage
    icon={Users}
    title="Employees & Teams"
    description="Manage your organisation's people and team structure. Define reporting hierarchies, roles, and team memberships that power RIPPLE's impact propagation engine."
    accentColor="brand"
    features={[
      { icon: Users, title: 'Employee Directory', description: 'Searchable directory of all employees with role, team, clearance level, and contact information.' },
      { icon: UserPlus, title: 'Employee Management', description: 'Add, edit, and deactivate employee profiles. Manage role assignments and team memberships.' },
      { icon: Network, title: 'Team Hierarchy', description: 'Visual org chart showing team structure, reporting lines, and cross-functional relationships.' },
      { icon: Search, title: 'Advanced Search', description: 'Find employees by name, role, team, department, location, or clearance level.' },
      { icon: ShieldCheck, title: 'Clearance Management', description: 'Assign and modify confidentiality clearance levels controlling what information employees can access.' },
      { icon: BarChart2, title: 'Impact Load Analytics', description: 'See which teams and individuals are most frequently impacted by decisions across the organisation.' },
    ]}
  />
)

export default Employees

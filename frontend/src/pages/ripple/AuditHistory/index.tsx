import React from 'react'
import {
  ClipboardList,
  Search,
  Filter,
  Calendar,
  Download,
  Shield,
} from 'lucide-react'
import { PlaceholderPage } from '../shared/PlaceholderPage'

const AuditHistory: React.FC = () => (
  <PlaceholderPage
    icon={ClipboardList}
    title="Audit History"
    description="Immutable, tamper-proof audit log capturing every action, approval, modification, and notification event across the platform. Full accountability for every decision and its consequences."
    accentColor="violet"
    features={[
      { icon: ClipboardList, title: 'Audit Timeline', description: 'Chronological event stream with actor, timestamp, action type, and affected entity for every platform event.' },
      { icon: Search, title: 'Full-Text Search', description: 'Search audit logs by user, decision, action type, or any text content across the full history.' },
      { icon: Filter, title: 'Advanced Filters', description: 'Filter by date range, actor, event type, decision, or team. Compose complex queries for investigations.' },
      { icon: Calendar, title: 'Date Range Picker', description: 'Select custom date ranges to view audit activity for a specific period or compliance window.' },
      { icon: Download, title: 'Export & Reports', description: 'Export audit logs as CSV or PDF for compliance reporting, legal discovery, or external audits.' },
      { icon: Shield, title: 'Integrity Verification', description: 'Hash-verified log entries ensuring the audit trail has not been tampered with or modified.' },
    ]}
  />
)

export default AuditHistory

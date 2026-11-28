import React, { useState } from 'react'
import { Eye, Edit, ChevronLeft, ChevronRight, Mail, MapPin, Users } from 'lucide-react'
import { Avatar } from '@/components/ui'
import type { EmployeeRecord } from '../data'
import { STATUS_CONFIG, ROLE_CONFIG, CLEARANCE_CONFIG } from '../utils'

interface Props {
  employees: EmployeeRecord[]
  onSelectEmployee: (emp: EmployeeRecord) => void
  onEditEmployee: (emp: EmployeeRecord) => void
}

const ITEMS_PER_PAGE = 8

export const EmployeesCardGrid: React.FC<Props> = ({
  employees,
  onSelectEmployee,
  onEditEmployee,
}) => {
  const [currentPage, setCurrentPage] = useState(1)

  const totalPages = Math.ceil(employees.length / ITEMS_PER_PAGE) || 1
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const currentItems = employees.slice(startIndex, startIndex + ITEMS_PER_PAGE)

  return (
    <div className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-4">
        {currentItems.length === 0 ? (
          <div className="col-span-full py-16 text-center text-ws-400 bg-white rounded-xl border border-ws-100">
            No employees found matching current filters.
          </div>
        ) : (
          currentItems.map((emp) => {
            const sc = STATUS_CONFIG[emp.status]
            const rc = ROLE_CONFIG[emp.role]
            const cc = CLEARANCE_CONFIG[emp.clearance]

            return (
              <div
                key={emp.id}
                onClick={() => onSelectEmployee(emp)}
                className="bg-white rounded-xl border border-ws-100 p-5 shadow-xs hover:shadow-md transition-all hover:-translate-y-0.5 cursor-pointer flex flex-col justify-between group"
              >
                <div>
                  {/* Top card row */}
                  <div className="flex items-start justify-between gap-2 mb-3">
                    <Avatar name={emp.name} size="lg" />
                    <div className="flex flex-col items-end gap-1">
                      <span className={`inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[10px] font-medium border ${sc.badgeClass}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${sc.dotClass}`} />
                        {sc.label}
                      </span>
                      <span className="font-mono text-[10px] text-ws-400">{emp.id}</span>
                    </div>
                  </div>

                  {/* Name & Job Title */}
                  <h3 className="font-semibold text-ws-900 group-hover:text-brand-700 transition-colors text-sm line-clamp-1">
                    {emp.name}
                  </h3>
                  <p className="text-xs text-ws-600 font-medium mt-0.5 line-clamp-1">
                    {emp.jobTitle}
                  </p>

                  {/* Team & Department chips */}
                  <div className="mt-3 flex flex-wrap gap-1.5">
                    <span className="text-[10px] font-medium px-2 py-0.5 bg-ws-100 text-ws-700 rounded-md">
                      {emp.team}
                    </span>
                    <span className={`text-[10px] font-semibold px-2 py-0.5 rounded-md border ${rc.badgeClass}`}>
                      {rc.label}
                    </span>
                  </div>

                  {/* Contact Snippets */}
                  <div className="mt-3.5 space-y-1 text-[11px] text-ws-500 border-t border-ws-100 pt-3">
                    <div className="flex items-center gap-2 truncate">
                      <Mail className="w-3.5 h-3.5 text-ws-400 shrink-0" />
                      <span className="truncate">{emp.email}</span>
                    </div>
                    <div className="flex items-center gap-2 truncate">
                      <MapPin className="w-3.5 h-3.5 text-ws-400 shrink-0" />
                      <span className="truncate">{emp.location}</span>
                    </div>
                  </div>
                </div>

                {/* Footer card row */}
                <div className="mt-4 pt-3 border-t border-ws-100 flex items-center justify-between">
                  <div className="flex items-center gap-1.5">
                    <span className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${cc.badgeClass}`}>
                      {cc.label}
                    </span>
                    {emp.directReportsCount > 0 && (
                      <span className="flex items-center gap-1 text-[10px] text-ws-500 font-medium">
                        <Users className="w-3 h-3 text-ws-400" />
                        {emp.directReportsCount} reports
                      </span>
                    )}
                  </div>

                  <div
                    className="flex items-center gap-1"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <button
                      onClick={() => onEditEmployee(emp)}
                      title="Edit"
                      className="p-1 text-ws-400 hover:text-ws-700 rounded transition-colors"
                    >
                      <Edit className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onSelectEmployee(emp)}
                      title="View Details"
                      className="p-1 text-ws-400 hover:text-brand-600 rounded transition-colors"
                    >
                      <Eye className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              </div>
            )
          })
        )}
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 bg-white rounded-xl border border-ws-100 text-xs text-ws-500">
          <span>
            Showing <strong className="text-ws-800">{startIndex + 1}</strong> to{' '}
            <strong className="text-ws-800">
              {Math.min(startIndex + ITEMS_PER_PAGE, employees.length)}
            </strong>{' '}
            of <strong className="text-ws-800">{employees.length}</strong> employees
          </span>
          <div className="flex items-center gap-1">
            <button
              disabled={currentPage === 1}
              onClick={() => setCurrentPage((p) => Math.max(1, p - 1))}
              className="p-1.5 rounded-md hover:bg-ws-50 disabled:opacity-30 disabled:pointer-events-none text-ws-700 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-medium">
              Page {currentPage} of {totalPages}
            </span>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-md hover:bg-ws-50 disabled:opacity-30 disabled:pointer-events-none text-ws-700 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

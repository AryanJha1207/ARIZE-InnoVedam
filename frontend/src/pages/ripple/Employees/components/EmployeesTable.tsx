import React, { useState } from 'react'
import { Eye, Edit, ChevronLeft, ChevronRight } from 'lucide-react'
import { Avatar } from '@/components/ui'
import type { EmployeeRecord } from '../data'
import { STATUS_CONFIG, ROLE_CONFIG, CLEARANCE_CONFIG } from '../utils'

interface Props {
  employees: EmployeeRecord[]
  onSelectEmployee: (emp: EmployeeRecord) => void
  onEditEmployee: (emp: EmployeeRecord) => void
}

const ITEMS_PER_PAGE = 8

export const EmployeesTable: React.FC<Props> = ({
  employees,
  onSelectEmployee,
  onEditEmployee,
}) => {
  const [currentPage, setCurrentPage] = useState(1)

  const totalPages = Math.ceil(employees.length / ITEMS_PER_PAGE) || 1
  const startIndex = (currentPage - 1) * ITEMS_PER_PAGE
  const currentItems = employees.slice(startIndex, startIndex + ITEMS_PER_PAGE)

  return (
    <div className="bg-white rounded-xl border border-ws-100 overflow-hidden shadow-xs">
      <div className="overflow-x-auto">
        <table className="w-full text-left border-collapse">
          <thead>
            <tr className="bg-ws-50 border-b border-ws-100 text-[11px] font-semibold text-ws-500 uppercase tracking-wider">
              <th className="py-3 px-4">Employee</th>
              <th className="py-3 px-4">Job Title</th>
              <th className="py-3 px-4">Department & Team</th>
              <th className="py-3 px-4">Role</th>
              <th className="py-3 px-4">Status</th>
              <th className="py-3 px-4">Clearance</th>
              <th className="py-3 px-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-ws-100 text-xs">
            {currentItems.length === 0 ? (
              <tr>
                <td colSpan={7} className="py-12 text-center text-ws-400">
                  No employees found matching current filters.
                </td>
              </tr>
            ) : (
              currentItems.map((emp) => {
                const sc = STATUS_CONFIG[emp.status]
                const rc = ROLE_CONFIG[emp.role]
                const cc = CLEARANCE_CONFIG[emp.clearance]

                return (
                  <tr
                    key={emp.id}
                    onClick={() => onSelectEmployee(emp)}
                    className="hover:bg-ws-50 transition-colors cursor-pointer group"
                  >
                    {/* Employee Avatar + Name + ID */}
                    <td className="py-3 px-4">
                      <div className="flex items-center gap-3">
                        <Avatar name={emp.name} size="md" />
                        <div>
                          <p className="font-semibold text-ws-900 group-hover:text-brand-700 transition-colors">
                            {emp.name}
                          </p>
                          <p className="font-mono text-[10px] text-ws-400 mt-0.5">{emp.id} · {emp.email}</p>
                        </div>
                      </div>
                    </td>

                    {/* Job Title */}
                    <td className="py-3 px-4">
                      <p className="font-medium text-ws-800">{emp.jobTitle}</p>
                    </td>

                    {/* Department & Team */}
                    <td className="py-3 px-4">
                      <p className="text-ws-700 font-medium">{emp.team}</p>
                      <p className="text-[11px] text-ws-400">{emp.department}</p>
                    </td>

                    {/* Role */}
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-0.5 rounded-full text-[10px] font-semibold border ${rc.badgeClass}`}>
                        {rc.label}
                      </span>
                    </td>

                    {/* Status */}
                    <td className="py-3 px-4">
                      <span className={`inline-flex items-center gap-1.5 px-2 py-0.5 rounded-full text-[10px] font-medium border ${sc.badgeClass}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${sc.dotClass}`} />
                        {sc.label}
                      </span>
                    </td>

                    {/* Clearance */}
                    <td className="py-3 px-4">
                      <span className={`inline-flex px-2 py-0.5 rounded-md text-[10px] font-semibold ${cc.badgeClass}`}>
                        {cc.label}
                      </span>
                    </td>

                    {/* Actions */}
                    <td className="py-3 px-4 text-right">
                      <div
                        className="inline-flex items-center gap-1"
                        onClick={(e) => e.stopPropagation()}
                      >
                        <button
                          onClick={() => onSelectEmployee(emp)}
                          title="View Profile"
                          className="p-1.5 text-ws-400 hover:text-brand-600 hover:bg-brand-50 rounded-md transition-colors"
                        >
                          <Eye className="w-4 h-4" />
                        </button>
                        <button
                          onClick={() => onEditEmployee(emp)}
                          title="Edit Employee"
                          className="p-1.5 text-ws-400 hover:text-ws-700 hover:bg-ws-100 rounded-md transition-colors"
                        >
                          <Edit className="w-4 h-4" />
                        </button>
                      </div>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      {/* Pagination Footer */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between px-4 py-3 bg-ws-50 border-t border-ws-100 text-xs text-ws-500">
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
              className="p-1.5 rounded-md hover:bg-white disabled:opacity-30 disabled:pointer-events-none text-ws-700 transition-colors"
            >
              <ChevronLeft className="w-4 h-4" />
            </button>
            <span className="px-2 font-medium">
              Page {currentPage} of {totalPages}
            </span>
            <button
              disabled={currentPage === totalPages}
              onClick={() => setCurrentPage((p) => Math.min(totalPages, p + 1))}
              className="p-1.5 rounded-md hover:bg-white disabled:opacity-30 disabled:pointer-events-none text-ws-700 transition-colors"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
          </div>
        </div>
      )}
    </div>
  )
}

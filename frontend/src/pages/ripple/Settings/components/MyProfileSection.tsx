import React, { useState, useEffect } from 'react'
import { Edit2, Check, X, Mail, Phone, MapPin, Building2, Users, Shield } from 'lucide-react'
import { Avatar, Button, Input } from '@/components/ui'
import { useRippleSettings } from '@/context/settings'
import { useRippleToast } from '@/context/toast'

export const MyProfileSection: React.FC = () => {
  const { settings, updateProfile } = useRippleSettings()
  const { success } = useRippleToast()
  const profile = settings.profile

  const [isEditing, setIsEditing] = useState(false)
  const [name, setName] = useState(profile.name)
  const [email, setEmail] = useState(profile.email)
  const [jobTitle, setJobTitle] = useState(profile.jobTitle)
  const [department, setDepartment] = useState(profile.department)
  const [team, setTeam] = useState(profile.team)
  const [phone, setPhone] = useState(profile.phone)
  const [location, setLocation] = useState(profile.location)
  const [errors, setErrors] = useState<Record<string, string>>({})

  useEffect(() => {
    setName(profile.name)
    setEmail(profile.email)
    setJobTitle(profile.jobTitle)
    setDepartment(profile.department)
    setTeam(profile.team)
    setPhone(profile.phone)
    setLocation(profile.location)
  }, [profile])

  const validate = () => {
    const errs: Record<string, string> = {}
    if (!name.trim()) errs.name = 'Full name is required'
    if (!email.trim()) errs.email = 'Email address is required'
    else if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = 'Enter a valid email address'
    if (!jobTitle.trim()) errs.jobTitle = 'Job title is required'
    setErrors(errs)
    return Object.keys(errs).length === 0
  }

  const handleSave = (e: React.FormEvent) => {
    e.preventDefault()
    if (!validate()) return
    updateProfile({
      name: name.trim(),
      email: email.trim(),
      jobTitle: jobTitle.trim(),
      department: department.trim(),
      team: team.trim(),
      phone: phone.trim(),
      location: location.trim(),
    })
    setIsEditing(false)
    success('Profile Updated', 'Your profile details are now reflected across the sidebar and top bar.')
  }

  const handleCancel = () => {
    setName(profile.name)
    setEmail(profile.email)
    setJobTitle(profile.jobTitle)
    setDepartment(profile.department)
    setTeam(profile.team)
    setPhone(profile.phone)
    setLocation(profile.location)
    setErrors({})
    setIsEditing(false)
  }

  return (
    <div className="bg-white rounded-xl border border-ws-100 p-6 shadow-xs space-y-6">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 border-b border-ws-100 pb-4">
        <div>
          <h2 className="text-lg font-semibold text-ws-900">My Profile</h2>
          <p className="text-xs text-ws-500 mt-0.5">
            Manage your personal identity, organizational placement, and contact information.
          </p>
        </div>

        {!isEditing && (
          <Button
            variant="secondary"
            size="sm"
            leadingIcon={<Edit2 className="w-3.5 h-3.5" />}
            onClick={() => setIsEditing(true)}
          >
            Edit Profile
          </Button>
        )}
      </div>

      {/* Avatar & Identity Banner */}
      <div className="flex flex-col sm:flex-row sm:items-center gap-4 p-4 rounded-xl bg-ws-50 border border-ws-100">
        <Avatar name={profile.name} size="xl" />
        <div className="flex-1 min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <h3 className="text-base font-bold text-ws-900">{profile.name}</h3>
            <span className="font-mono text-[11px] font-semibold bg-white px-2 py-0.5 rounded border border-ws-200 text-ws-600">
              {profile.id}
            </span>
            <span className="inline-flex items-center gap-1 text-[11px] font-semibold bg-purple-50 text-purple-700 px-2 py-0.5 rounded-full border border-purple-200">
              <Shield className="w-3 h-3" /> {profile.role}
            </span>
          </div>
          <p className="text-xs text-ws-600 font-medium mt-0.5">{profile.jobTitle}</p>
          <p className="text-[11px] text-ws-400 mt-0.5">
            {profile.department} · {profile.team}
          </p>
        </div>
      </div>

      {/* Form / Read-only Details */}
      {isEditing ? (
        <form onSubmit={handleSave} className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <Input
              label="Full Name *"
              value={name}
              onChange={(e) => setName(e.target.value)}
              error={errors.name}
            />
            <Input
              label="Email Address *"
              type="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              error={errors.email}
            />
            <Input
              label="Job Title *"
              value={jobTitle}
              onChange={(e) => setJobTitle(e.target.value)}
              error={errors.jobTitle}
            />
            <Input
              label="Department"
              value={department}
              onChange={(e) => setDepartment(e.target.value)}
            />
            <Input
              label="Team"
              value={team}
              onChange={(e) => setTeam(e.target.value)}
            />
            <Input
              label="Phone Number"
              value={phone}
              onChange={(e) => setPhone(e.target.value)}
            />
            <Input
              label="Office Location"
              value={location}
              onChange={(e) => setLocation(e.target.value)}
            />
            <div>
              <label className="block text-sm font-medium text-ws-700 mb-1.5">
                Employee ID (Read-only)
              </label>
              <input
                type="text"
                disabled
                value={profile.id}
                className="w-full h-9 px-3 rounded-lg border border-ws-200 bg-ws-100 text-sm text-ws-500 font-mono cursor-not-allowed"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2 pt-3 border-t border-ws-100">
            <Button
              type="button"
              variant="secondary"
              size="sm"
              leadingIcon={<X className="w-3.5 h-3.5" />}
              onClick={handleCancel}
            >
              Cancel Changes
            </Button>
            <Button
              type="submit"
              variant="primary"
              size="sm"
              leadingIcon={<Check className="w-3.5 h-3.5" />}
            >
              Save Changes
            </Button>
          </div>
        </form>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
          <div className="p-3.5 rounded-xl border border-ws-100 bg-ws-50/50 flex items-center gap-3">
            <Mail className="w-4 h-4 text-ws-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-semibold text-ws-400">Email Address</p>
              <p className="font-semibold text-ws-800 mt-0.5">{profile.email}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-ws-100 bg-ws-50/50 flex items-center gap-3">
            <Phone className="w-4 h-4 text-ws-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-semibold text-ws-400">Contact Number</p>
              <p className="font-semibold text-ws-800 mt-0.5">{profile.phone}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-ws-100 bg-ws-50/50 flex items-center gap-3">
            <Building2 className="w-4 h-4 text-ws-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-semibold text-ws-400">Department</p>
              <p className="font-semibold text-ws-800 mt-0.5">{profile.department}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-ws-100 bg-ws-50/50 flex items-center gap-3">
            <Users className="w-4 h-4 text-ws-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-semibold text-ws-400">Assigned Team</p>
              <p className="font-semibold text-ws-800 mt-0.5">{profile.team}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-ws-100 bg-ws-50/50 flex items-center gap-3">
            <MapPin className="w-4 h-4 text-ws-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-semibold text-ws-400">Office Location</p>
              <p className="font-semibold text-ws-800 mt-0.5">{profile.location}</p>
            </div>
          </div>
          <div className="p-3.5 rounded-xl border border-ws-100 bg-ws-50/50 flex items-center gap-3">
            <Shield className="w-4 h-4 text-ws-400 shrink-0" />
            <div>
              <p className="text-[10px] uppercase font-semibold text-ws-400">Governance Role</p>
              <p className="font-semibold text-ws-800 mt-0.5">{profile.role}</p>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}

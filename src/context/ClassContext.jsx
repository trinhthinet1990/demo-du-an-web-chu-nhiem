import { useMemo, useState } from 'react'
import { ClassContext } from './contexts'

/**
 * Lưu trạng thái lớp học và vai trò đang hoạt động của người dùng.
 */
export function ClassProvider({ children }) {
  const [memberships, setMemberships] = useState([])
  const [activeMembership, setActiveMembership] = useState(null)

  const value = useMemo(
    () => ({
      memberships,
      setMemberships,
      activeMembership,
      setActiveMembership,
      activeClass: activeMembership?.classes ?? null,
      activeRole: activeMembership?.role ?? null,
    }),
    [memberships, activeMembership]
  )

  return <ClassContext.Provider value={value}>{children}</ClassContext.Provider>
}

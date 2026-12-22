import { createContext, useCallback, useContext, useEffect, useState } from 'react'
import {
  getDemoPreferredRole,
  loadDemoDb,
  loadDemoSession,
  resetDemoDb,
  subscribeDemoAuth,
} from '../lib/demoStore'
import {
  fetchActiveMemberships,
  fetchUserProfile,
  signInAsDemoRole,
} from '../services/authService'

const AuthContext = createContext(null)

export function AuthProvider({ children }) {
  const [session, setSession] = useState(() => loadDemoSession())
  const [profile, setProfile] = useState(null)
  const [memberships, setMemberships] = useState([])
  const [activeMembershipId, setActiveMembershipId] = useState(null)
  const [privacyMode, setPrivacyMode] = useState(false)
  const [dataLoading, setDataLoading] = useState(false)
  const [demoVersion, setDemoVersion] = useState(0)

  // Lắng nghe thay đổi phiên đăng nhập nội bộ & reset dữ liệu Demo
  useEffect(() => {
    // Khởi tạo sẵn dữ liệu giả lập vào localStorage ngay khi mở app
    loadDemoDb()

    const unsubscribe = subscribeDemoAuth((event, nextSession) => {
      setSession(nextSession ?? null)
      if (event === 'DATA_RESET') {
        setDemoVersion((v) => v + 1)
      }
    })

    // Đồng bộ nếu mở nhiều tab trình duyệt
    const handleStorage = (e) => {
      if (e.key && e.key.startsWith('nth_11a5_demo_')) {
        setSession(loadDemoSession())
        setDemoVersion((v) => v + 1)
      }
    }
    window.addEventListener('storage', handleStorage)

    return () => {
      unsubscribe()
      window.removeEventListener('storage', handleStorage)
    }
  }, [])

  const loadUserData = useCallback(async (userId) => {
    if (!userId) {
      setProfile(null)
      setMemberships([])
      setActiveMembershipId(null)
      return
    }

    setDataLoading(true)
    try {
      const [userProfile, userMemberships] = await Promise.all([
        fetchUserProfile(userId),
        fetchActiveMemberships(userId),
      ])

      setProfile(userProfile)
      setMemberships(userMemberships)

      const preferredRole = getDemoPreferredRole()
      setActiveMembershipId((prevId) => {
        if (preferredRole) {
          const preferred = userMemberships.find((m) => m.role === preferredRole)
          if (preferred) return preferred.id
        }
        if (prevId && userMemberships.some((m) => m.id === prevId)) {
          return prevId
        }
        const teacherRole = userMemberships.find((m) => m.role === 'homeroom_teacher')
        return teacherRole?.id || userMemberships[0]?.id || null
      })
    } catch (err) {
      console.error('Lỗi tải hồ sơ và phân quyền Demo:', err)
    } finally {
      setDataLoading(false)
    }
  }, [])

  useEffect(() => {
    loadUserData(session?.user?.id)
  }, [session?.user?.id, demoVersion, loadUserData])

  const switchDemoRole = useCallback(async (roleKey) => {
    await signInAsDemoRole(roleKey)
    setDemoVersion((v) => v + 1)
  }, [])

  const resetDemoData = useCallback(() => {
    resetDemoDb()
  }, [])

  const activeMembership =
    memberships.find((m) => m.id === activeMembershipId) || memberships[0] || null
  const activeRole = activeMembership?.role || null
  const effectivePrivacyMode = activeRole === 'homeroom_teacher' && privacyMode

  const value = {
    session,
    user: session?.user || null,
    profile,
    memberships,
    activeMembership,
    activeClass: activeMembership?.classes || null,
    activeRole,
    privacyMode: effectivePrivacyMode,
    setPrivacyMode,
    togglePrivacyMode: () => setPrivacyMode((prev) => !prev),
    setActiveMembershipId,
    refreshUserData: () => loadUserData(session?.user?.id),
    switchDemoRole,
    resetDemoData,
    demoVersion,
    loading: dataLoading,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth phải được sử dụng bên trong AuthProvider')
  return ctx
}

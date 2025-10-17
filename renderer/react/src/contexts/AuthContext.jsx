import { createContext, useContext, useState, useEffect } from 'react'

const AuthContext = createContext(null)

export const useAuth = () => {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

// SSR 호환 스토리지 헬퍼
const getStorageItem = (key) => {
  if (typeof window === 'undefined') return null
  
  // rememberMe가 true면 localStorage, 아니면 sessionStorage
  const remembered = localStorage.getItem('rememberMe') === 'true'
  const storage = remembered ? localStorage : sessionStorage
  
  return storage.getItem(key) || localStorage.getItem(key)
}

const setStorageItem = (key, value, remember = false) => {
  if (typeof window === 'undefined') return
  
  const storage = remember ? localStorage : sessionStorage
  storage.setItem(key, value)
}

const removeStorageItem = (key) => {
  if (typeof window === 'undefined') return
  
  localStorage.removeItem(key)
  sessionStorage.removeItem(key)
}

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    // 클라이언트에서만 실행
    if (typeof window === 'undefined') {
      setLoading(false)
      return
    }

    // 저장된 사용자 정보 복원
    const storedUser = getStorageItem('user')
    const storedToken = getStorageItem('token')
    
    if (storedUser && storedToken) {
      try {
        const userData = JSON.parse(storedUser)
        setUser(userData)
        
        // 토큰 유효성 검증 (선택적)
        validateToken(storedToken).catch(() => {
          // 토큰이 유효하지 않으면 로그아웃
          logout()
        })
      } catch (err) {
        console.error('사용자 정보 복원 실패:', err)
        logout()
      }
    }
    
    setLoading(false)
  }, [])

  const validateToken = async (token) => {
    try {
      const response = await fetch('/api/auth/validate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ token })
      })
      return response.ok
    } catch (err) {
      return false
    }
  }

  const login = (userData, token, remember = false) => {
    setUser(userData)
    
    setStorageItem('user', JSON.stringify(userData), remember)
    setStorageItem('token', token, remember)
    
    if (remember) {
      localStorage.setItem('rememberMe', 'true')
    }
  }

  const logout = () => {
    setUser(null)
    removeStorageItem('user')
    removeStorageItem('token')
    removeStorageItem('rememberMe')
  }

  const updateUser = (updatedData) => {
    const newUser = { ...user, ...updatedData }
    setUser(newUser)
    
    const remembered = localStorage.getItem('rememberMe') === 'true'
    setStorageItem('user', JSON.stringify(newUser), remembered)
  }

  const hasPermission = (permission) => {
    if (!user) return false
    if (user.role === 'admin') return true
    return user.permissions?.includes(permission) || false
  }

  const canEdit = () => {
    if (!user) return false
    if (user.is_blocked) return false
    if (user.role === 'admin' || user.role === 'moderator') return true
    return hasPermission('edit')
  }

  const canDelete = () => {
    if (!user) return false
    if (user.role === 'admin' || user.role === 'moderator') return true
    return hasPermission('delete')
  }

  const isAdmin = () => {
    return user?.role === 'admin'
  }

  const isModerator = () => {
    return user?.role === 'moderator' || user?.role === 'admin'
  }

  const value = {
    user,
    loading,
    login,
    logout,
    updateUser,
    hasPermission,
    canEdit,
    canDelete,
    isAdmin,
    isModerator,
    isAuthenticated: !!user
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

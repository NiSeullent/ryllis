const API_BASE = ''  // 상대 경로 사용

export const authAPI = {
  // 로그인
  login: async (username, password) => {
    const response = await fetch(`${API_BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username, password })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || '로그인 실패')
    }
    return response.json()
  },

  // 회원가입
  register: async (userData) => {
    const response = await fetch(`${API_BASE}/api/auth/register`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(userData)
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.message || '회원가입 실패')
    }
    return response.json()
  },

  // 로그아웃
  logout: async () => {
    const token = localStorage.getItem('token')
    const response = await fetch(`${API_BASE}/api/auth/logout`, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${token}`
      }
    })
    return response.ok
  },

  // 프로필 조회
  getProfile: async (username) => {
    const response = await fetch(`${API_BASE}/api/users/profile/get`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ username })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '프로필 조회 실패')
    }
    return response.json()
  },

  // 프로필 수정
  updateProfile: async (userId, userData) => {
    const token = localStorage.getItem('token')
    const response = await fetch(`${API_BASE}/api/users/profile/update`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        user_id: userId,
        nickname: userData.nickname,
        email: userData.email,
        bio: userData.bio
      })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '프로필 수정 실패')
    }
    return response.json()
  },

  // 비밀번호 변경
  changePassword: async (userId, oldPassword, newPassword) => {
    const token = localStorage.getItem('token')
    const response = await fetch(`${API_BASE}/api/users/password`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({ 
        user_id: userId,
        old_password: oldPassword, 
        new_password: newPassword 
      })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '비밀번호 변경 실패')
    }
    return response.json()
  }
}

export const adminAPI = {
  // 사용자 목록
  getUsers: async (page = 0, limit = 50) => {
    const response = await fetch(`${API_BASE}/api/admin/users`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ limit, offset: page * limit })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '사용자 목록 조회 실패')
    }
    return response.json()
  },

  // 사용자 차단
  blockUser: async (userId, blockData) => {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    const response = await fetch(`${API_BASE}/api/admin/users/block`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        user_id: userId,
        blocked_by: user.id,
        type: blockData.type,
        reason: blockData.reason,
        duration: blockData.duration
      })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '사용자 차단 실패')
    }
    return response.json()
  },

  // 차단 해제
  unblockUser: async (userId) => {
    const response = await fetch(`${API_BASE}/api/admin/users/unblock`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '차단 해제 실패')
    }
    return response.json()
  },

  // 경고 추가
  warnUser: async (userId, reason) => {
    const user = JSON.parse(localStorage.getItem('user') || '{}')
    const response = await fetch(`${API_BASE}/api/admin/users/warn`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ 
        user_id: userId,
        issued_by: user.id,
        reason 
      })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '경고 추가 실패')
    }
    return response.json()
  },

  // 권한 수정
  updatePermissions: async (userId, permissions) => {
    const response = await fetch(`${API_BASE}/api/admin/users/permissions`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, permissions })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '권한 수정 실패')
    }
    return response.json()
  },

  // 역할 변경
  updateRole: async (userId, role) => {
    const response = await fetch(`${API_BASE}/api/admin/users/role`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ user_id: userId, role })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '역할 변경 실패')
    }
    return response.json()
  },

  // 차단 목록
  getBlockedUsers: async () => {
    const response = await fetch(`${API_BASE}/api/admin/blocked`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || '차단 목록 조회 실패')
    }
    return response.json()
  },

  // ACL 규칙 조회
  getACLRules: async () => {
    const response = await fetch(`${API_BASE}/api/admin/acl`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({})
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'ACL 규칙 조회 실패')
    }
    return response.json()
  },

  // ACL 규칙 추가
  addACLRule: async (ruleData) => {
    const response = await fetch(`${API_BASE}/api/admin/acl/add`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(ruleData)
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'ACL 규칙 추가 실패')
    }
    return response.json()
  },

  // ACL 규칙 삭제
  deleteACLRule: async (ruleId) => {
    const response = await fetch(`${API_BASE}/api/admin/acl/delete`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ rule_id: ruleId })
    })
    if (!response.ok) {
      const error = await response.json()
      throw new Error(error.error || 'ACL 규칙 삭제 실패')
    }
    return response.json()
  }
}


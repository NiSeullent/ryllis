import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { adminAPI } from '@/utils/authAPI'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

function UserManagementPage() {
  const { isAdmin } = useAuth()
  const [users, setUsers] = useState([])
  const [loading, setLoading] = useState(true)
  const [isClient, setIsClient] = useState(false)
  const [selectedUser, setSelectedUser] = useState(null)
  const [blockForm, setBlockForm] = useState({
    type: 'permanent',
    duration: 7,
    reason: ''
  })
  const [warnReason, setWarnReason] = useState('')

  useEffect(() => {
    setIsClient(true)
  }, [])

  useEffect(() => {
    if (!isClient) return
    
    if (!isAdmin()) {
      alert('관리자 권한이 필요합니다.')
      window.location.href = '/'
      return
    }

    fetchUsers()
  }, [isClient, isAdmin])

  const fetchUsers = async () => {
    try {
      setLoading(true)
      const data = await adminAPI.getUsers()
      setUsers(data)
    } catch (err) {
      console.error('사용자 목록 조회 실패:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleBlockUser = async (userId) => {
    if (!confirm('이 사용자를 차단하시겠습니까?')) return

    try {
      await adminAPI.blockUser(userId, blockForm)
      alert('사용자가 차단되었습니다.')
      fetchUsers()
      setSelectedUser(null)
    } catch (err) {
      alert(err.message)
    }
  }

  const handleUnblockUser = async (userId) => {
    if (!confirm('이 사용자의 차단을 해제하시겠습니까?')) return

    try {
      await adminAPI.unblockUser(userId)
      alert('차단이 해제되었습니다.')
      fetchUsers()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleWarnUser = async (userId) => {
    if (!warnReason.trim()) {
      alert('경고 사유를 입력해주세요.')
      return
    }

    try {
      await adminAPI.warnUser(userId, warnReason)
      alert('경고가 추가되었습니다.')
      setWarnReason('')
      fetchUsers()
      setSelectedUser(null)
    } catch (err) {
      alert(err.message)
    }
  }

  const handleRoleChange = async (userId, newRole) => {
    if (!confirm(`사용자의 역할을 ${newRole}(으)로 변경하시겠습니까?`)) return

    try {
      await adminAPI.updateRole(userId, newRole)
      alert('역할이 변경되었습니다.')
      fetchUsers()
    } catch (err) {
      alert(err.message)
    }
  }

  const getRoleBadge = (role) => {
    const roleConfig = {
      admin: { label: '관리자', variant: 'destructive' },
      moderator: { label: '중재자', variant: 'secondary' },
      user: { label: '사용자', variant: 'outline' }
    }
    const config = roleConfig[role] || roleConfig.user
    return <Badge variant={config.variant}>{config.label}</Badge>
  }

  if (!isClient || loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-lg text-muted-foreground">로딩 중...</div>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-7xl mx-auto space-y-6">
      <Card className="border-2">
        <CardHeader className="border-b-2 bg-muted/30">
          <CardTitle className="text-2xl">👥 회원 관리</CardTitle>
        </CardHeader>
      </Card>

      {/* 사용자 목록 */}
      <Card className="border-2">
        <CardHeader className="border-b-2 bg-muted/30">
          <div className="flex justify-between items-center">
            <CardTitle>사용자 목록 ({users.length}명)</CardTitle>
            <Button onClick={fetchUsers} variant="outline" size="sm">
              🔄 새로고침
            </Button>
          </div>
        </CardHeader>
        <CardContent className="pt-4">
          <div className="space-y-2">
            {users.map(user => (
              <div key={user.id} className="border-2 rounded p-4 hover:bg-accent transition-colors">
                <div className="flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-3 mb-2">
                      <h3 className="font-bold">{user.nickname || user.username}</h3>
                      {getRoleBadge(user.role)}
                      {user.is_blocked && (
                        <Badge variant="destructive">차단됨</Badge>
                      )}
                      {user.warning_count > 0 && (
                        <Badge variant="outline" className="text-yellow-600 border-yellow-600">
                          경고 {user.warning_count}
                        </Badge>
                      )}
                    </div>
                    <div className="text-sm text-muted-foreground space-y-1">
                      <p>아이디: @{user.username}</p>
                      <p>이메일: {user.email}</p>
                      <p>가입일: {new Date(user.created_at).toLocaleDateString()}</p>
                      <p>기여: {user.edit_count || 0}회</p>
                    </div>
                  </div>
                  <div className="flex gap-2">
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setSelectedUser(selectedUser?.id === user.id ? null : user)}
                    >
                      {selectedUser?.id === user.id ? '닫기' : '관리'}
                    </Button>
                  </div>
                </div>

                {/* 관리 옵션 */}
                {selectedUser?.id === user.id && (
                  <div className="mt-4 pt-4 border-t-2 space-y-4">
                    {/* 역할 변경 */}
                    <div>
                      <label className="block text-sm font-medium mb-2">역할 변경</label>
                      <div className="flex gap-2">
                        <Button
                          size="sm"
                          variant={user.role === 'user' ? 'default' : 'outline'}
                          onClick={() => handleRoleChange(user.id, 'user')}
                        >
                          사용자
                        </Button>
                        <Button
                          size="sm"
                          variant={user.role === 'moderator' ? 'secondary' : 'outline'}
                          onClick={() => handleRoleChange(user.id, 'moderator')}
                        >
                          중재자
                        </Button>
                        <Button
                          size="sm"
                          variant={user.role === 'admin' ? 'destructive' : 'outline'}
                          onClick={() => handleRoleChange(user.id, 'admin')}
                        >
                          관리자
                        </Button>
                      </div>
                    </div>

                    {/* 경고 */}
                    <div>
                      <label className="block text-sm font-medium mb-2">경고 추가</label>
                      <div className="flex gap-2">
                        <Input
                          placeholder="경고 사유"
                          value={warnReason}
                          onChange={(e) => setWarnReason(e.target.value)}
                        />
                        <Button
                          size="sm"
                          variant="outline"
                          onClick={() => handleWarnUser(user.id)}
                        >
                          경고
                        </Button>
                      </div>
                    </div>

                    {/* 차단/차단 해제 */}
                    <div>
                      <label className="block text-sm font-medium mb-2">차단 관리</label>
                      {!user.is_blocked ? (
                        <div className="space-y-2">
                          <div className="flex gap-2">
                            <select
                              className="px-3 py-2 border-2 border-input rounded-md bg-background text-sm"
                              value={blockForm.type}
                              onChange={(e) => setBlockForm(prev => ({ ...prev, type: e.target.value }))}
                            >
                              <option value="permanent">영구 차단</option>
                              <option value="temporary">일시 차단</option>
                            </select>
                            {blockForm.type === 'temporary' && (
                              <Input
                                type="number"
                                placeholder="일수"
                                value={blockForm.duration}
                                onChange={(e) => setBlockForm(prev => ({ ...prev, duration: parseInt(e.target.value) }))}
                                className="w-24"
                              />
                            )}
                          </div>
                          <Input
                            placeholder="차단 사유"
                            value={blockForm.reason}
                            onChange={(e) => setBlockForm(prev => ({ ...prev, reason: e.target.value }))}
                          />
                          <Button
                            size="sm"
                            variant="destructive"
                            onClick={() => handleBlockUser(user.id)}
                          >
                            차단 실행
                          </Button>
                        </div>
                      ) : (
                        <div className="space-y-2">
                          <p className="text-sm text-destructive">
                            차단됨: {user.block_reason}
                          </p>
                          {user.block_until && (
                            <p className="text-sm text-muted-foreground">
                              해제 예정: {new Date(user.block_until).toLocaleDateString()}
                            </p>
                          )}
                          <Button
                            size="sm"
                            variant="outline"
                            onClick={() => handleUnblockUser(user.id)}
                          >
                            차단 해제
                          </Button>
                        </div>
                      )}
                    </div>
                  </div>
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default UserManagementPage


import { useState, useEffect } from 'react'
import { useParams, Link } from 'react-router-dom'
import { useAuth } from '@/contexts/AuthContext'
import { authAPI } from '@/utils/authAPI'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import RightSidebar from '@/components/RightSidebar'

function ProfilePage() {
  const { username } = useParams()
  const { user: currentUser, updateUser } = useAuth()
  const [user, setUser] = useState(null)
  const [loading, setLoading] = useState(true)
  const [editing, setEditing] = useState(false)
  const [formData, setFormData] = useState({
    nickname: '',
    email: '',
    bio: ''
  })
  const [passwordForm, setPasswordForm] = useState({
    oldPassword: '',
    newPassword: '',
    newPasswordConfirm: ''
  })

  const isOwnProfile = currentUser?.username === username

  useEffect(() => {
    const fetchProfile = async () => {
      try {
        setLoading(true)
        const data = await authAPI.getProfile(username)
        setUser(data)
        if (isOwnProfile) {
          setFormData({
            nickname: data.nickname || '',
            email: data.email || '',
            bio: data.bio || ''
          })
        }
      } catch (err) {
        console.error('프로필 조회 실패:', err)
      } finally {
        setLoading(false)
      }
    }

    fetchProfile()
  }, [username, isOwnProfile])

  const handleProfileUpdate = async (e) => {
    e.preventDefault()
    
    if (!currentUser?.id) {
      alert('로그인이 필요합니다.')
      return
    }

    try {
      const updated = await authAPI.updateProfile(currentUser.id, formData)
      setUser(updated)
      updateUser(updated)
      setEditing(false)
      alert('✅ 프로필이 성공적으로 수정되었습니다!')
    } catch (err) {
      alert('❌ ' + err.message)
    }
  }

  const handlePasswordChange = async (e) => {
    e.preventDefault()
    
    if (!currentUser?.id) {
      alert('로그인이 필요합니다.')
      return
    }

    if (passwordForm.newPassword !== passwordForm.newPasswordConfirm) {
      alert('❌ 새 비밀번호가 일치하지 않습니다.')
      return
    }

    if (passwordForm.newPassword.length < 8) {
      alert('❌ 비밀번호는 최소 8자 이상이어야 합니다.')
      return
    }

    try {
      await authAPI.changePassword(currentUser.id, passwordForm.oldPassword, passwordForm.newPassword)
      setPasswordForm({ oldPassword: '', newPassword: '', newPasswordConfirm: '' })
      alert('✅ 비밀번호가 성공적으로 변경되었습니다!')
    } catch (err) {
      alert('❌ ' + err.message)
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

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-lg text-muted-foreground">로딩 중...</div>
      </div>
    )
  }

  if (!user) {
    return (
      <div className="flex">
        <div className="flex-1 p-6">
          <Card className="border-2">
            <CardContent className="py-12 text-center">
              <h2 className="text-2xl font-bold mb-4">사용자를 찾을 수 없습니다</h2>
              <Button asChild variant="outline">
                <Link to="/">홈으로</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
        <RightSidebar />
      </div>
    )
  }

  return (
    <div className="flex">
      <div className="flex-1 p-6 space-y-6">
        {/* 프로필 헤더 */}
        <Card className="border-2">
          <CardHeader className="border-b-2 bg-muted/30">
            <div className="flex items-start justify-between">
              <div>
                <div className="flex items-center gap-3 mb-2">
                  <CardTitle className="text-2xl">{user.nickname || user.username}</CardTitle>
                  {getRoleBadge(user.role)}
                  {user.is_blocked && (
                    <Badge variant="destructive">차단됨</Badge>
                  )}
                </div>
                <p className="text-sm text-muted-foreground">@{user.username}</p>
              </div>
              {isOwnProfile && (
                <Button variant="outline" size="sm" onClick={() => setEditing(!editing)}>
                  {editing ? '취소' : '✏️ 프로필 수정'}
                </Button>
              )}
            </div>
          </CardHeader>
          <CardContent className="pt-6 space-y-4">
            <div className="grid grid-cols-2 gap-4 text-sm">
              <div>
                <span className="text-muted-foreground">가입일:</span>{' '}
                <span className="font-medium">{new Date(user.created_at).toLocaleDateString()}</span>
              </div>
              <div>
                <span className="text-muted-foreground">기여:</span>{' '}
                <span className="font-medium">{user.edit_count || 0}회</span>
              </div>
              <div>
                <span className="text-muted-foreground">경고:</span>{' '}
                <span className="font-medium">{user.warning_count || 0}회</span>
              </div>
              <div>
                <span className="text-muted-foreground">마지막 활동:</span>{' '}
                <span className="font-medium">{new Date(user.last_login).toLocaleDateString()}</span>
              </div>
            </div>
            {user.bio && (
              <div className="border-t-2 pt-4">
                <p className="text-sm">{user.bio}</p>
              </div>
            )}
          </CardContent>
        </Card>

        {/* 프로필 수정 */}
        {isOwnProfile && editing && (
          <Card className="border-2">
            <CardHeader className="border-b-2 bg-muted/30">
              <CardTitle>✏️ 프로필 정보 수정</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                다른 사용자에게 표시될 정보를 수정할 수 있습니다
              </p>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handleProfileUpdate} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">
                    닉네임
                    <span className="text-xs text-muted-foreground ml-2">(선택사항)</span>
                  </label>
                  <Input
                    value={formData.nickname}
                    onChange={(e) => setFormData(prev => ({ ...prev, nickname: e.target.value }))}
                    placeholder="표시될 닉네임 입력"
                    maxLength={50}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    닉네임을 설정하지 않으면 아이디가 표시됩니다
                  </p>
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    이메일
                    <span className="text-xs text-muted-foreground ml-2">(선택사항)</span>
                  </label>
                  <Input
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData(prev => ({ ...prev, email: e.target.value }))}
                    placeholder="email@example.com"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    자기소개
                    <span className="text-xs text-muted-foreground ml-2">(최대 500자)</span>
                  </label>
                  <textarea
                    value={formData.bio}
                    onChange={(e) => setFormData(prev => ({ ...prev, bio: e.target.value }))}
                    placeholder="자신을 소개하는 글을 작성해보세요"
                    className="w-full px-3 py-2 border-2 border-input rounded-md bg-background text-sm focus:outline-none focus:ring-2 focus:ring-ring resize-vertical"
                    rows={4}
                    maxLength={500}
                  />
                  <p className="text-xs text-muted-foreground mt-1">
                    {formData.bio?.length || 0} / 500자
                  </p>
                </div>
                <div className="flex gap-2">
                  <Button type="submit">💾 저장</Button>
                  <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                    취소
                  </Button>
                </div>
              </form>
            </CardContent>
          </Card>
        )}

        {/* 비밀번호 변경 */}
        {isOwnProfile && (
          <Card className="border-2">
            <CardHeader className="border-b-2 bg-muted/30">
              <CardTitle>🔒 비밀번호 변경</CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                계정 보안을 위해 정기적으로 비밀번호를 변경하세요
              </p>
            </CardHeader>
            <CardContent className="pt-6">
              <form onSubmit={handlePasswordChange} className="space-y-4">
                <div>
                  <label className="block text-sm font-medium mb-2">현재 비밀번호</label>
                  <Input
                    type="password"
                    value={passwordForm.oldPassword}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, oldPassword: e.target.value }))}
                    placeholder="현재 사용 중인 비밀번호"
                    required
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">
                    새 비밀번호
                    <span className="text-xs text-muted-foreground ml-2">(최소 8자)</span>
                  </label>
                  <Input
                    type="password"
                    value={passwordForm.newPassword}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, newPassword: e.target.value }))}
                    placeholder="새로운 비밀번호 입력"
                    required
                    minLength={8}
                  />
                  {passwordForm.newPassword && passwordForm.newPassword.length < 8 && (
                    <p className="text-xs text-destructive mt-1">
                      ⚠️ 비밀번호는 최소 8자 이상이어야 합니다
                    </p>
                  )}
                </div>
                <div>
                  <label className="block text-sm font-medium mb-2">새 비밀번호 확인</label>
                  <Input
                    type="password"
                    value={passwordForm.newPasswordConfirm}
                    onChange={(e) => setPasswordForm(prev => ({ ...prev, newPasswordConfirm: e.target.value }))}
                    placeholder="새 비밀번호 재입력"
                    required
                  />
                  {passwordForm.newPasswordConfirm && 
                   passwordForm.newPassword !== passwordForm.newPasswordConfirm && (
                    <p className="text-xs text-destructive mt-1">
                      ⚠️ 비밀번호가 일치하지 않습니다
                    </p>
                  )}
                  {passwordForm.newPasswordConfirm && 
                   passwordForm.newPassword === passwordForm.newPasswordConfirm && 
                   passwordForm.newPassword.length >= 8 && (
                    <p className="text-xs text-green-600 mt-1">
                      ✓ 비밀번호가 일치합니다
                    </p>
                  )}
                </div>
                <Button 
                  type="submit"
                  disabled={
                    !passwordForm.oldPassword || 
                    !passwordForm.newPassword || 
                    !passwordForm.newPasswordConfirm ||
                    passwordForm.newPassword !== passwordForm.newPasswordConfirm ||
                    passwordForm.newPassword.length < 8
                  }
                >
                  비밀번호 변경
                </Button>
              </form>
            </CardContent>
          </Card>
        )}

        {/* 활동 내역 */}
        <Card className="border-2">
          <CardHeader className="border-b-2 bg-muted/30">
            <CardTitle>최근 활동</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <p className="text-sm text-muted-foreground text-center py-4">
              활동 내역이 없습니다.
            </p>
          </CardContent>
        </Card>
      </div>

      <RightSidebar />
    </div>
  )
}

export default ProfilePage


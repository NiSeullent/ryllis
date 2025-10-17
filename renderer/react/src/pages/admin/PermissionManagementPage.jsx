import { useState, useEffect } from 'react'
import { useAuth } from '@/contexts/AuthContext'
import { adminAPI } from '@/utils/authAPI'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

function PermissionManagementPage() {
  const { isAdmin } = useAuth()
  const [aclRules, setAclRules] = useState([])
  const [loading, setLoading] = useState(true)
  const [isClient, setIsClient] = useState(false)
  const [showAddForm, setShowAddForm] = useState(false)
  const [newRule, setNewRule] = useState({
    resource_type: 'wiki',
    resource_pattern: '',
    action: 'edit',
    role: '',
    user: '',
    allow: true
  })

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

    fetchACLRules()
  }, [isClient, isAdmin])

  const fetchACLRules = async () => {
    try {
      setLoading(true)
      const data = await adminAPI.getACLRules()
      setAclRules(data)
    } catch (err) {
      console.error('ACL 규칙 조회 실패:', err)
    } finally {
      setLoading(false)
    }
  }

  const handleAddRule = async (e) => {
    e.preventDefault()

    try {
      await adminAPI.addACLRule(newRule)
      alert('ACL 규칙이 추가되었습니다.')
      setNewRule({
        resource_type: 'wiki',
        resource_pattern: '',
        action: 'edit',
        role: '',
        user: '',
        allow: true
      })
      setShowAddForm(false)
      fetchACLRules()
    } catch (err) {
      alert(err.message)
    }
  }

  const handleDeleteRule = async (ruleId) => {
    if (!confirm('이 ACL 규칙을 삭제하시겠습니까?')) return

    try {
      await adminAPI.deleteACLRule(ruleId)
      alert('ACL 규칙이 삭제되었습니다.')
      fetchACLRules()
    } catch (err) {
      alert(err.message)
    }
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
          <div className="flex justify-between items-center">
            <CardTitle className="text-2xl">🔐 권한 및 ACL 관리</CardTitle>
            <Button onClick={() => setShowAddForm(!showAddForm)} size="sm">
              {showAddForm ? '취소' : '+ 규칙 추가'}
            </Button>
          </div>
        </CardHeader>
      </Card>

      {/* ACL 규칙 추가 폼 */}
      {showAddForm && (
        <Card className="border-2">
          <CardHeader className="border-b-2 bg-muted/30">
            <CardTitle>새 ACL 규칙 추가</CardTitle>
          </CardHeader>
          <CardContent className="pt-6">
            <form onSubmit={handleAddRule} className="space-y-4">
              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">리소스 타입</label>
                  <select
                    className="w-full px-3 py-2 border-2 border-input rounded-md bg-background"
                    value={newRule.resource_type}
                    onChange={(e) => setNewRule(prev => ({ ...prev, resource_type: e.target.value }))}
                  >
                    <option value="wiki">위키</option>
                    <option value="blog">블로그</option>
                    <option value="comment">댓글</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">액션</label>
                  <select
                    className="w-full px-3 py-2 border-2 border-input rounded-md bg-background"
                    value={newRule.action}
                    onChange={(e) => setNewRule(prev => ({ ...prev, action: e.target.value }))}
                  >
                    <option value="read">읽기</option>
                    <option value="edit">편집</option>
                    <option value="delete">삭제</option>
                    <option value="create">생성</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">
                  리소스 패턴 (예: /wiki/protected-*, /blog/*)
                </label>
                <Input
                  placeholder="리소스 경로 패턴"
                  value={newRule.resource_pattern}
                  onChange={(e) => setNewRule(prev => ({ ...prev, resource_pattern: e.target.value }))}
                  required
                />
              </div>

              <div className="grid grid-cols-2 gap-4">
                <div>
                  <label className="block text-sm font-medium mb-2">역할 (선택)</label>
                  <select
                    className="w-full px-3 py-2 border-2 border-input rounded-md bg-background"
                    value={newRule.role}
                    onChange={(e) => setNewRule(prev => ({ ...prev, role: e.target.value }))}
                  >
                    <option value="">선택 안함</option>
                    <option value="admin">관리자</option>
                    <option value="moderator">중재자</option>
                    <option value="user">사용자</option>
                  </select>
                </div>

                <div>
                  <label className="block text-sm font-medium mb-2">특정 사용자 (선택)</label>
                  <Input
                    placeholder="사용자명"
                    value={newRule.user}
                    onChange={(e) => setNewRule(prev => ({ ...prev, user: e.target.value }))}
                  />
                </div>
              </div>

              <div>
                <label className="block text-sm font-medium mb-2">규칙 타입</label>
                <div className="flex gap-4">
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={newRule.allow}
                      onChange={() => setNewRule(prev => ({ ...prev, allow: true }))}
                    />
                    <span>허용 (Allow)</span>
                  </label>
                  <label className="flex items-center gap-2">
                    <input
                      type="radio"
                      checked={!newRule.allow}
                      onChange={() => setNewRule(prev => ({ ...prev, allow: false }))}
                    />
                    <span>거부 (Deny)</span>
                  </label>
                </div>
              </div>

              <Button type="submit">규칙 추가</Button>
            </form>
          </CardContent>
        </Card>
      )}

      {/* 기본 권한 설명 */}
      <Card className="border-2">
        <CardHeader className="border-b-2 bg-muted/30">
          <CardTitle>기본 권한 체계</CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <div className="space-y-4 text-sm">
            <div className="border-2 rounded p-4">
              <h3 className="font-bold mb-2 flex items-center gap-2">
                <Badge variant="destructive">관리자</Badge>
              </h3>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>모든 문서 읽기, 편집, 삭제 가능</li>
                <li>사용자 관리 및 차단</li>
                <li>ACL 규칙 설정</li>
                <li>시스템 설정 변경</li>
              </ul>
            </div>

            <div className="border-2 rounded p-4">
              <h3 className="font-bold mb-2 flex items-center gap-2">
                <Badge variant="secondary">중재자</Badge>
              </h3>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>모든 문서 읽기, 편집 가능</li>
                <li>신고된 콘텐츠 관리</li>
                <li>사용자 경고</li>
                <li>일부 보호된 문서 편집 가능</li>
              </ul>
            </div>

            <div className="border-2 rounded p-4">
              <h3 className="font-bold mb-2 flex items-center gap-2">
                <Badge variant="outline">사용자</Badge>
              </h3>
              <ul className="list-disc list-inside space-y-1 text-muted-foreground">
                <li>문서 읽기, 편집, 생성 가능</li>
                <li>자신이 작성한 콘텐츠 삭제 가능</li>
                <li>보호된 문서는 읽기만 가능</li>
              </ul>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* ACL 규칙 목록 */}
      <Card className="border-2">
        <CardHeader className="border-b-2 bg-muted/30">
          <CardTitle>ACL 규칙 목록 ({aclRules.length}개)</CardTitle>
        </CardHeader>
        <CardContent className="pt-4">
          {aclRules.length === 0 ? (
            <p className="text-center text-muted-foreground py-8">
              ACL 규칙이 없습니다.
            </p>
          ) : (
            <div className="space-y-2">
              {aclRules.map(rule => (
                <div key={rule.id} className="border-2 rounded p-4 flex items-start justify-between">
                  <div className="flex-1">
                    <div className="flex items-center gap-2 mb-2">
                      <Badge variant={rule.allow ? 'default' : 'destructive'}>
                        {rule.allow ? 'ALLOW' : 'DENY'}
                      </Badge>
                      <Badge variant="outline">{rule.resource_type}</Badge>
                      <Badge variant="outline">{rule.action}</Badge>
                    </div>
                    <div className="text-sm space-y-1">
                      <p>
                        <span className="text-muted-foreground">패턴:</span>{' '}
                        <code className="bg-muted px-2 py-0.5 rounded">{rule.resource_pattern}</code>
                      </p>
                      {rule.role && (
                        <p>
                          <span className="text-muted-foreground">역할:</span> {rule.role}
                        </p>
                      )}
                      {rule.user && (
                        <p>
                          <span className="text-muted-foreground">사용자:</span> @{rule.user}
                        </p>
                      )}
                      <p className="text-xs text-muted-foreground">
                        생성일: {new Date(rule.created_at).toLocaleString()}
                      </p>
                    </div>
                  </div>
                  <Button
                    size="sm"
                    variant="destructive"
                    onClick={() => handleDeleteRule(rule.id)}
                  >
                    삭제
                  </Button>
                </div>
              ))}
            </div>
          )}
        </CardContent>
      </Card>

      {/* 권한 테스트 */}
      <Card className="border-2 bg-muted/50">
        <CardHeader className="border-b-2">
          <CardTitle>권한 사용 예시</CardTitle>
        </CardHeader>
        <CardContent className="pt-6 space-y-3 text-sm">
          <div>
            <h4 className="font-bold mb-1">특정 문서 편집 제한</h4>
            <code className="bg-background px-2 py-1 rounded text-xs">
              리소스: wiki, 패턴: /wiki/protected-page, 액션: edit, 역할: moderator, 허용: true
            </code>
            <p className="text-muted-foreground mt-1">
              → /wiki/protected-page는 중재자 이상만 편집 가능
            </p>
          </div>

          <div>
            <h4 className="font-bold mb-1">특정 사용자 차단</h4>
            <code className="bg-background px-2 py-1 rounded text-xs">
              리소스: *, 패턴: *, 액션: edit, 사용자: baduser, 허용: false
            </code>
            <p className="text-muted-foreground mt-1">
              → baduser는 모든 편집 불가
            </p>
          </div>

          <div>
            <h4 className="font-bold mb-1">카테고리별 권한</h4>
            <code className="bg-background px-2 py-1 rounded text-xs">
              리소스: blog, 패턴: /blog/admin/*, 액션: *, 역할: admin, 허용: true
            </code>
            <p className="text-muted-foreground mt-1">
              → /blog/admin/* 하위 글은 관리자만 접근 가능
            </p>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default PermissionManagementPage


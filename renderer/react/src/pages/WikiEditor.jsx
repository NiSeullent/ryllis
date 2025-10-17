import { useState, useEffect, useRef } from 'react'
import { useParams, useNavigate, Link, useLocation } from 'react-router-dom'
import { renderNamumark } from '../utils/namumark'
import { wikiAPI, aclAPI } from '../utils/api'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

function WikiEditor() {
  const { slug } = useParams()
  const navigate = useNavigate()
  const location = useLocation()
  const { isAuthenticated, user } = useAuth()
  const textareaRef = useRef(null)
  const isEdit = !!slug

  const [formData, setFormData] = useState({
    id: null,
    title: '',
    slug: '',
    content: '',
    tags: '',
    is_protected: false,
    protection_level: 'authenticated', // 'protected' | 'authenticated' | 'open'
    comment: ''
  })
  const [activeTab, setActiveTab] = useState('edit') // 'edit' | 'preview' | 'permissions'
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [aclRules, setAclRules] = useState([])
  const [newAcl, setNewAcl] = useState({ resource: '', action: '', role: '' })
  const [aclLoading, setAclLoading] = useState(false)
  const [isClient, setIsClient] = useState(false)

  // 클라이언트 마운트 감지
  useEffect(() => {
    setIsClient(true)
  }, [])

  // 권한 체크 (클라이언트에서만 실행)
  // 새 문서 생성은 로그인 필요
  useEffect(() => {
    if (!isClient) return // 클라이언트가 로드될 때까지 대기
    
    if (!isEdit && !isAuthenticated) {
      alert('새 문서를 만들려면 로그인이 필요합니다.')
      navigate('/login')
    }
  }, [isClient, isAuthenticated, navigate, isEdit])

  // ACL 규칙 로드 (클라이언트에서만)
  useEffect(() => {
    const fetchAclRules = async () => {
      if (!isClient) return // 클라이언트가 로드될 때까지 대기
      if (!user || (user.role !== 'admin' && user.role !== 'moderator')) return
      
      try {
        setAclLoading(true)
        const rules = await aclAPI.list()
        setAclRules(rules || [])
      } catch (err) {
        console.error('ACL 규칙 로드 실패:', err)
      } finally {
        setAclLoading(false)
      }
    }

    fetchAclRules()
  }, [isClient, user])

  useEffect(() => {
    const fetchPage = async () => {
      if (!isEdit) {
        const queryParams = new URLSearchParams(location.search)
        const suggestedSlug = queryParams.get('slug')
        if (suggestedSlug) {
          setFormData(prev => ({ ...prev, slug: suggestedSlug }))
        }
        return
      }

      try {
        setLoading(true)
        setError(null)
        const page = await wikiAPI.get(slug)
        
        // 보호 수준에 따른 수정 권한 체크 (클라이언트에서만)
        if (isClient) {
          const protectionLevel = page.protection_level || 'authenticated'
          
          if (protectionLevel === 'protected') {
            // 보호됨: 관리자/중재자만
            if (user?.role !== 'admin' && user?.role !== 'moderator') {
              alert('이 문서는 보호되어 있어 관리자와 중재자만 수정할 수 있습니다.')
              navigate(`/wiki/${slug}`)
              return
            }
          } else if (protectionLevel === 'authenticated') {
            // 인증 필요: 로그인한 사용자만
            if (!isAuthenticated) {
              alert('이 문서는 로그인한 사용자만 수정할 수 있습니다.')
              navigate('/login')
              return
            }
          }
          // open인 경우 권한 체크 없음
        }
        
        setFormData({
          id: page.id,
          title: page.title,
          slug: page.slug,
          content: page.content,
          tags: page.tags ? page.tags.join(', ') : '',
          is_protected: page.is_protected || false,
          protection_level: page.protection_level || 'authenticated',
          comment: ''
        })
      } catch (err) {
        console.error('위키 페이지 로드 실패:', err)
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchPage()
  }, [isEdit, slug, location, user, navigate, isClient, isAuthenticated])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const generateSlug = () => {
    const slug = formData.title
      .toLowerCase()
      .replace(/[^a-z0-9가-힣]+/g, '-')
      .replace(/^-+|-+$/g, '')
    
    setFormData(prev => ({ ...prev, slug }))
  }

  // ACL 규칙 추가
  const handleAddAcl = async () => {
    if (!newAcl.resource || !newAcl.action || !newAcl.role) {
      alert('모든 필드를 입력해주세요.')
      return
    }

    try {
      const rule = await aclAPI.add(newAcl.resource, newAcl.action, newAcl.role)
      setAclRules(prev => [...prev, rule])
      setNewAcl({ resource: '', action: '', role: '' })
      alert('ACL 규칙이 추가되었습니다.')
    } catch (err) {
      alert(`ACL 규칙 추가 실패: ${err.message}`)
    }
  }

  // ACL 규칙 삭제
  const handleDeleteAcl = async (ruleId) => {
    if (!confirm('이 ACL 규칙을 삭제하시겠습니까?')) return

    try {
      await aclAPI.delete(ruleId)
      setAclRules(prev => prev.filter(r => r.id !== ruleId))
      alert('ACL 규칙이 삭제되었습니다.')
    } catch (err) {
      alert(`ACL 규칙 삭제 실패: ${err.message}`)
    }
  }

  // 편집 도구: 텍스트 삽입
  const insertText = (prefix, suffix = '', placeholder = '') => {
    const textarea = textareaRef.current
    if (!textarea) return

    const start = textarea.selectionStart
    const end = textarea.selectionEnd
    const selectedText = formData.content.substring(start, end)
    const textToInsert = selectedText || placeholder

    const newContent = 
      formData.content.substring(0, start) +
      prefix + textToInsert + suffix +
      formData.content.substring(end)

    setFormData(prev => ({ ...prev, content: newContent }))

    // 커서 위치 조정
    setTimeout(() => {
      const newPosition = start + prefix.length + (selectedText ? selectedText.length : 0)
      textarea.focus()
      textarea.setSelectionRange(newPosition, newPosition + (selectedText ? 0 : placeholder.length))
    }, 0)
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    
    if (!formData.comment && isEdit) {
      if (!confirm('변경 사항 설명을 입력하지 않았습니다. 계속하시겠습니까?')) {
        return
      }
    }

    setSaving(true)

    try {
      const tagsArray = formData.tags.split(',').map(t => t.trim()).filter(Boolean)
      
      // 작성자 결정: 로그인 사용자 > 익명 (IP 기반)
      let editorName = user?.username
      if (!editorName) {
        // 비로그인 사용자의 경우 (개방 문서만 가능)
        editorName = `익명:${Date.now().toString(36).slice(-6)}`
      }
      
      const pageData = {
        title: formData.title,
        slug: formData.slug,
        content: formData.content,
        tags: tagsArray,
        editor: editorName,
        is_protected: formData.is_protected,
        protection_level: formData.protection_level
      }

      if (isEdit) {
        pageData.id = formData.id
        await wikiAPI.update(pageData, formData.comment || '내용 수정')
        alert('위키 페이지가 수정되었습니다.')
      } else {
        await wikiAPI.create(pageData)
        alert('위키 페이지가 생성되었습니다.')
      }
      
      navigate(`/wiki/${formData.slug}`)
    } catch (error) {
      console.error('저장 실패:', error)
      alert(`저장 중 오류가 발생했습니다: ${error.message}`)
      setSaving(false)
    }
  }

  if (loading) {
    return (
      <div className="flex items-center justify-center py-12">
        <div className="text-lg text-muted-foreground">로딩 중...</div>
      </div>
    )
  }

  if (error) {
    return (
      <div className="p-6">
        <Card className="border-destructive">
          <CardContent className="pt-6 space-y-4">
            <p className="text-destructive font-bold">위키 페이지를 불러올 수 없습니다</p>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button asChild variant="secondary">
              <Link to="/wiki">목록으로 돌아가기</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="min-h-screen bg-background">
      {/* MediaWiki-style Header */}
      <div className="border-b-2 border-border bg-card">
        <div className="max-w-7xl mx-auto px-4 py-3">
          <div className="flex items-center justify-between">
            <div>
              <h1 className="text-2xl font-bold text-foreground">
                {isEdit ? `${formData.title} 편집` : '새 문서 만들기'}
              </h1>
              {isEdit && (
                <div className="text-sm text-muted-foreground mt-1">
                  <Link to={`/wiki/${slug}`} className="hover:text-primary">← {slug}</Link>
                </div>
              )}
            </div>
            <div className="flex gap-2">
              <Button type="button" variant="outline" size="sm" onClick={() => navigate('/wiki')}>
                취소
              </Button>
            </div>
          </div>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="max-w-7xl mx-auto px-4 py-6 space-y-4">
        {/* MediaWiki-style Tabs */}
        <div className="flex gap-0 border-b-2 border-border">
          <button
            type="button"
            className={`px-6 py-2 text-sm font-medium border-2 border-b-0 rounded-t-md transition-colors ${
              activeTab === 'edit'
                ? 'bg-background text-foreground border-border -mb-0.5'
                : 'bg-muted text-muted-foreground border-transparent hover:text-foreground'
            }`}
            onClick={() => setActiveTab('edit')}
          >
            📝 편집
          </button>
          <button
            type="button"
            className={`px-6 py-2 text-sm font-medium border-2 border-b-0 rounded-t-md transition-colors ${
              activeTab === 'preview'
                ? 'bg-background text-foreground border-border -mb-0.5'
                : 'bg-muted text-muted-foreground border-transparent hover:text-foreground'
            }`}
            onClick={() => setActiveTab('preview')}
          >
            👁️ 미리보기
          </button>
          {(user?.role === 'admin' || user?.role === 'moderator') && (
            <button
              type="button"
              className={`px-6 py-2 text-sm font-medium border-2 border-b-0 rounded-t-md transition-colors ${
                activeTab === 'permissions'
                  ? 'bg-background text-foreground border-border -mb-0.5'
                  : 'bg-muted text-muted-foreground border-transparent hover:text-foreground'
              }`}
              onClick={() => setActiveTab('permissions')}
            >
              🔐 권한
            </button>
          )}
        </div>

        {activeTab === 'edit' ? (
          <>
            {/* 제목 & 슬러그 (새 문서만) */}
            {!isEdit && (
              <div className="space-y-3">
                <div>
                  <label className="block text-sm font-medium mb-1.5">문서 제목</label>
                  <Input
                    type="text"
                    name="title"
                    value={formData.title}
                    onChange={handleChange}
                    required
                    placeholder="문서의 제목을 입력하세요"
                    className="font-medium"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium mb-1.5 flex items-center gap-2">
                    URL 슬러그
                    <Button
                      type="button"
                      variant="link"
                      size="sm"
                      onClick={generateSlug}
                      className="h-auto p-0 text-xs"
                    >
                      (제목에서 자동 생성)
                    </Button>
                  </label>
                  <Input
                    type="text"
                    name="slug"
                    value={formData.slug}
                    onChange={handleChange}
                    required
                    placeholder="url-friendly-name"
                    pattern="[a-z0-9\-]+"
                    className="font-mono text-sm"
                  />
                </div>
              </div>
            )}

            {/* MediaWiki-style Toolbar */}
            <div className="flex flex-wrap gap-1 p-2 bg-muted border-2 border-border rounded">
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText("'''", "'''", '굵게')} title="굵게 (Ctrl+B)">
                <strong>B</strong>
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText("''", "''", '기울임')} title="기울임 (Ctrl+I)">
                <em>I</em>
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('[[', ']]', '링크')} title="내부 링크">
                🔗
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('[[파일:', '|width=300]]', '이미지.jpg')} title="이미지">
                🖼️
              </Button>
              <span className="w-px bg-border mx-1"></span>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('\n== ', ' ==\n', '제목')} title="제목 2">
                H2
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('\n=== ', ' ===\n', '제목')} title="제목 3">
                H3
              </Button>
              <span className="w-px bg-border mx-1"></span>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('\n* ', '', '항목')} title="리스트">
                •
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('\n1. ', '', '항목')} title="번호 리스트">
                1.
              </Button>
              <span className="w-px bg-border mx-1"></span>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('{{{', '}}}', '코드')} title="인라인 코드">
                &lt;/&gt;
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('\n||', '||\n', '셀1||셀2')} title="테이블">
                ⊞
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('\n----\n', '')} title="구분선">
                ─
              </Button>
              <span className="w-px bg-border mx-1"></span>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('[br]', '')} title="줄바꿈">
                ↵
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('[목차]', '')} title="목차">
                📑
              </Button>
              <Button type="button" size="sm" variant="ghost" onClick={() => insertText('[* ', ']', '각주 내용')} title="각주">
                [*]
              </Button>
            </div>

            {/* Content Editor */}
            <div>
              <textarea
                ref={textareaRef}
                name="content"
                value={formData.content}
                onChange={handleChange}
                required
                rows={25}
                placeholder="문서 내용을 입력하세요...&#10;&#10;나무마크 문법을 사용할 수 있습니다.&#10;위 도구 모음의 버튼을 사용하거나 직접 입력하세요."
                className="w-full px-4 py-3 border-2 border-input rounded-md bg-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-vertical"
                style={{ lineHeight: '1.6' }}
              />
            </div>

          </>
        ) : activeTab === 'permissions' ? (
          /* Permissions Tab */
          <div className="space-y-6">
            <Card className="border-2 border-primary/20">
              <CardContent className="pt-6 space-y-6">
                {/* 문서 보호 수준 */}
                <div className="space-y-3">
                  <div className="flex items-start gap-3">
                    <div className="flex-1">
                      <h3 className="text-lg font-bold text-foreground mb-1">🔒 문서 보호 수준</h3>
                      <p className="text-sm text-muted-foreground">
                        문서의 편집 권한 수준을 설정합니다. 누가 이 문서를 편집할 수 있는지 결정합니다.
                      </p>
                    </div>
                  </div>
                  
                  <div className="pl-6 space-y-3">
                    {/* 보호됨 (관리자/중재자만) */}
                    <label className="flex items-start gap-3 cursor-pointer group">
                      <input
                        type="radio"
                        name="protection_level"
                        value="protected"
                        checked={formData.protection_level === 'protected'}
                        onChange={(e) => {
                          setFormData(prev => ({ 
                            ...prev, 
                            protection_level: e.target.value,
                            is_protected: true 
                          }))
                        }}
                        className="w-5 h-5 mt-0.5"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                          🔐 보호됨 (Protected)
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          관리자와 중재자만 편집 가능. 일반 사용자와 비로그인 사용자는 열람만 가능합니다.
                        </div>
                      </div>
                    </label>

                    {/* 인증 필요 (로그인 사용자) */}
                    <label className="flex items-start gap-3 cursor-pointer group">
                      <input
                        type="radio"
                        name="protection_level"
                        value="authenticated"
                        checked={formData.protection_level === 'authenticated'}
                        onChange={(e) => {
                          setFormData(prev => ({ 
                            ...prev, 
                            protection_level: e.target.value,
                            is_protected: false 
                          }))
                        }}
                        className="w-5 h-5 mt-0.5"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                          🔑 인증 필요 (Authenticated) <Badge variant="secondary" className="text-xs">기본값</Badge>
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          로그인한 사용자만 편집 가능. 일반적인 위키 문서에 적합합니다.
                        </div>
                      </div>
                    </label>

                    {/* 개방 (누구나) */}
                    <label className="flex items-start gap-3 cursor-pointer group">
                <input
                        type="radio"
                        name="protection_level"
                        value="open"
                        checked={formData.protection_level === 'open'}
                        onChange={(e) => {
                          setFormData(prev => ({ 
                            ...prev, 
                            protection_level: e.target.value,
                            is_protected: false 
                          }))
                        }}
                        className="w-5 h-5 mt-0.5"
                      />
                      <div className="flex-1">
                        <div className="font-medium text-foreground group-hover:text-primary transition-colors flex items-center gap-2">
                          🌐 개방 (Open)
                        </div>
                        <div className="text-xs text-muted-foreground mt-1">
                          비로그인 사용자를 포함한 누구나 편집 가능. 완전히 개방된 문서입니다.
                        </div>
                      </div>
              </label>

                    {/* 상태 표시 */}
                    {formData.protection_level === 'protected' && (
                      <div className="ml-8 p-3 bg-red-50 dark:bg-red-950/20 border-2 border-red-500 rounded">
                        <p className="text-sm text-red-800 dark:text-red-200 flex items-start gap-2">
                          <span className="text-lg">🔐</span>
                          <span>
                            <strong>보호된 문서</strong> - 관리자와 중재자만 편집할 수 있습니다.
                          </span>
                        </p>
                      </div>
                    )}
                    {formData.protection_level === 'open' && (
                      <div className="ml-8 p-3 bg-green-50 dark:bg-green-950/20 border-2 border-green-500 rounded">
                        <p className="text-sm text-green-800 dark:text-green-200 flex items-start gap-2">
                          <span className="text-lg">🌐</span>
                          <span>
                            <strong>개방 문서</strong> - 로그인하지 않은 사용자도 편집할 수 있습니다. 반달리즘에 주의하세요.
                          </span>
                        </p>
                      </div>
                    )}
                  </div>
                </div>

                {/* 권한 정보 */}
                <div className="pt-4 border-t-2 border-border">
                  <h4 className="font-bold text-sm text-foreground mb-3">📋 보호 수준별 편집 권한</h4>
                  <div className="space-y-3 text-sm">
                    <div className="p-2 bg-red-50 dark:bg-red-950/20 border border-red-200 dark:border-red-800 rounded">
                      <div className="font-bold text-foreground mb-1">🔐 보호됨</div>
                      <div className="text-xs text-muted-foreground">
                        ✓ 관리자 · ✓ 중재자 · ✗ 일반 사용자 · ✗ 비로그인 사용자
                      </div>
                    </div>
                    <div className="p-2 bg-blue-50 dark:bg-blue-950/20 border border-blue-200 dark:border-blue-800 rounded">
                      <div className="font-bold text-foreground mb-1">🔑 인증 필요</div>
                      <div className="text-xs text-muted-foreground">
                        ✓ 관리자 · ✓ 중재자 · ✓ 일반 사용자 · ✗ 비로그인 사용자
                      </div>
                    </div>
                    <div className="p-2 bg-green-50 dark:bg-green-950/20 border border-green-200 dark:border-green-800 rounded">
                      <div className="font-bold text-foreground mb-1">🌐 개방</div>
                      <div className="text-xs text-muted-foreground">
                        ✓ 관리자 · ✓ 중재자 · ✓ 일반 사용자 · ✓ 비로그인 사용자
                      </div>
                    </div>
                  </div>
                </div>

                {/* 현재 권한 표시 */}
                <div className="pt-4 border-t-2 border-border">
                  <div className="flex items-center justify-between p-3 bg-muted/50 rounded">
                    <div>
                      <div className="text-sm font-medium text-foreground">현재 사용자</div>
                      <div className="text-xs text-muted-foreground mt-0.5">{user?.username}</div>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="px-3 py-1 bg-primary text-primary-foreground rounded-full text-xs font-bold">
                        {user?.role === 'admin' ? '👑 관리자' : user?.role === 'moderator' ? '⚖️ 중재자' : '👤 사용자'}
                      </span>
                    </div>
                  </div>
                </div>
              </CardContent>
            </Card>

            {/* 추가 정보 */}
            <div className="text-sm text-muted-foreground bg-muted/30 border-2 border-border rounded p-4">
              <p className="font-bold text-foreground mb-2">💡 참고사항</p>
              <ul className="space-y-1 list-disc list-inside">
                <li>문서 보호는 반달리즘 방지 및 중요 문서 보존을 위해 사용됩니다.</li>
                <li>보호 설정은 언제든지 변경할 수 있습니다.</li>
                <li>보호된 문서도 모든 사용자가 열람할 수 있습니다.</li>
              </ul>
            </div>

            {/* ACL (Access Control List) 관리 */}
            {user?.role === 'admin' && (
              <Card className="border-2 border-blue-500/30">
                <CardContent className="pt-6 space-y-6">
                  <div>
                    <h3 className="text-lg font-bold text-foreground mb-1">🛡️ ACL (접근 제어 목록)</h3>
                    <p className="text-sm text-muted-foreground">
                      세분화된 권한 규칙을 관리합니다. 특정 리소스와 액션에 대한 역할별 접근 권한을 설정할 수 있습니다.
                    </p>
                  </div>

                  {/* ACL 규칙 추가 폼 */}
                  <div className="p-4 bg-muted/30 border-2 border-border rounded space-y-3">
                    <h4 className="font-bold text-sm text-foreground">새 ACL 규칙 추가</h4>
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                      <div>
                        <label className="block text-xs font-medium mb-1">리소스</label>
                        <Input
                          type="text"
                          value={newAcl.resource}
                          onChange={(e) => setNewAcl(prev => ({ ...prev, resource: e.target.value }))}
                          placeholder="예: wiki:문서슬러그"
                          className="text-sm"
                        />
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">액션</label>
                        <select
                          value={newAcl.action}
                          onChange={(e) => setNewAcl(prev => ({ ...prev, action: e.target.value }))}
                          className="w-full px-3 py-2 border-2 border-input rounded-md bg-background text-sm"
                        >
                          <option value="">선택하세요</option>
                          <option value="read">read (읽기)</option>
                          <option value="write">write (쓰기)</option>
                          <option value="delete">delete (삭제)</option>
                          <option value="admin">admin (관리)</option>
                        </select>
                      </div>
                      <div>
                        <label className="block text-xs font-medium mb-1">역할</label>
                        <select
                          value={newAcl.role}
                          onChange={(e) => setNewAcl(prev => ({ ...prev, role: e.target.value }))}
                          className="w-full px-3 py-2 border-2 border-input rounded-md bg-background text-sm"
                        >
                          <option value="">선택하세요</option>
                          <option value="user">user (일반 사용자)</option>
                          <option value="moderator">moderator (중재자)</option>
                          <option value="admin">admin (관리자)</option>
                        </select>
                      </div>
                    </div>
                    <Button type="button" onClick={handleAddAcl} size="sm" className="w-full">
                      ➕ ACL 규칙 추가
                    </Button>
                  </div>

                  {/* ACL 규칙 목록 */}
                  <div>
                    <h4 className="font-bold text-sm text-foreground mb-3">현재 ACL 규칙</h4>
                    {aclLoading ? (
                      <p className="text-sm text-muted-foreground text-center py-4">로딩 중...</p>
                    ) : aclRules.length === 0 ? (
                      <p className="text-sm text-muted-foreground text-center py-4 bg-muted/30 rounded">
                        등록된 ACL 규칙이 없습니다.
                      </p>
                    ) : (
                      <div className="space-y-2">
                        {aclRules.map(rule => (
                          <div key={rule.id} className="flex items-center justify-between p-3 bg-background border-2 border-border rounded hover:border-primary/50 transition-colors">
                            <div className="flex-1 space-y-1">
                              <div className="flex items-center gap-2">
                                <Badge variant="outline" className="font-mono text-xs">
                                  {rule.resource}
                                </Badge>
                                <span className="text-xs text-muted-foreground">→</span>
                                <Badge className="text-xs">
                                  {rule.action}
                                </Badge>
                                <span className="text-xs text-muted-foreground">→</span>
                                <Badge variant="secondary" className="text-xs">
                                  {rule.role}
                                </Badge>
                              </div>
                              {rule.created_at && (
                                <div className="text-xs text-muted-foreground">
                                  생성: {new Date(rule.created_at).toLocaleString('ko-KR')}
                                </div>
                              )}
                            </div>
                            <Button
                              type="button"
                              variant="destructive"
                              size="sm"
                              onClick={() => handleDeleteAcl(rule.id)}
                            >
                              삭제
                            </Button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* ACL 설명 */}
                  <div className="text-xs text-muted-foreground bg-blue-50 dark:bg-blue-950/20 border-2 border-blue-500/30 rounded p-3">
                    <p className="font-bold text-foreground mb-2">ℹ️ ACL 규칙 형식</p>
                    <ul className="space-y-1 list-disc list-inside">
                      <li><strong>리소스</strong>: 권한을 적용할 대상 (예: wiki:문서명, blog:*, user:username)</li>
                      <li><strong>액션</strong>: 허용할 작업 (read, write, delete, admin)</li>
                      <li><strong>역할</strong>: 권한을 부여할 사용자 역할 (user, moderator, admin)</li>
                      <li>와일드카드(*) 사용 가능: wiki:* (모든 위키 문서)</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            )}
          </div>
        ) : (
          /* Preview Tab */
          <div className="border-2 border-border rounded-md bg-card">
            <div className="p-6 border-b-2 border-border bg-muted/30">
              <h2 className="text-2xl font-bold">{formData.title || '(제목 없음)'}</h2>
              <div className="flex gap-2 mt-2 text-sm text-muted-foreground">
                <span className="font-mono">/{formData.slug || 'slug-not-set'}</span>
                {formData.tags && formData.tags.split(',').filter(t => t.trim()).map((tag, i) => (
                  <span key={i} className="px-2 py-0.5 bg-primary/10 rounded text-xs">
                    #{tag.trim()}
                  </span>
                ))}
              </div>
            </div>
            <div className="p-6">
              <article
                className="namumark-content max-w-none"
                dangerouslySetInnerHTML={{ 
                  __html: renderNamumark(formData.content || '\'\'(내용 없음)\'\'')
                }}
              />
            </div>
          </div>
        )}

        {/* MediaWiki-style Bottom Section */}
        <div className="border-2 border-border rounded-md bg-card">
          <div className="p-4 space-y-4">
            {/* Summary */}
            <div>
              <label className="block text-sm font-bold mb-2">
                {isEdit ? '편집 요약' : '생성 사유'} 
                <span className="text-muted-foreground font-normal ml-2">(선택사항)</span>
              </label>
              <Input
                type="text"
                name="comment"
                value={formData.comment}
                onChange={handleChange}
                placeholder={isEdit ? "무엇을 변경했는지 간단히 설명하세요 (예: 오타 수정, 내용 추가)" : "문서를 만드는 이유를 간단히 설명하세요"}
                className="font-normal"
              />
              <p className="text-xs text-muted-foreground mt-1.5">
                💡 변경 이력에 기록되어 다른 사용자들이 볼 수 있습니다.
              </p>
            </div>

            {/* Tags (새 문서만) */}
            {!isEdit && (
              <div>
                <label className="block text-sm font-bold mb-2">
                  태그 <span className="text-muted-foreground font-normal">(쉼표로 구분)</span>
                </label>
                <Input
                  type="text"
                  name="tags"
                  value={formData.tags}
                  onChange={handleChange}
                  placeholder="documentation, guide, tutorial"
                />
              </div>
            )}

            {/* Action Buttons */}
            <div className="flex items-center justify-between pt-2 border-t-2 border-border">
              <div className="text-sm text-muted-foreground">
                {isEdit && (
                  <span>
                    편집자: <strong className="text-foreground">{user?.username || 'Guest'}</strong>
                  </span>
                )}
              </div>
              <div className="flex gap-2">
                <Button
                  type="submit"
                  variant="default"
                  size="lg"
                  disabled={saving}
                  className="px-8 bg-primary hover:bg-primary/90"
                >
                  {saving ? '💾 저장 중...' : (isEdit ? '📝 변경 사항 게시' : '✨ 문서 만들기')}
                </Button>
                <Button
                  type="button"
                  variant="outline"
                  size="lg"
                  onClick={() => navigate(isEdit ? `/wiki/${slug}` : '/wiki')}
                >
                  취소
                </Button>
              </div>
            </div>
          </div>
        </div>

        {/* Help Panel (Collapsible) */}
        <details className="border-2 border-border rounded-md bg-muted/30">
          <summary className="px-4 py-3 cursor-pointer font-bold text-sm hover:bg-muted/50 transition-colors">
            📚 나무마크 문법 가이드
          </summary>
          <div className="px-4 pb-4 pt-2 space-y-4 text-sm">
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <h4 className="font-bold text-foreground mb-2">텍스트 서식</h4>
                <ul className="space-y-1.5 text-xs">
                  <li className="flex items-start gap-2">
                    <code className="bg-background px-2 py-0.5 rounded font-mono whitespace-nowrap">'''굵게'''</code>
                    <span className="text-muted-foreground">→ <strong>굵게</strong></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <code className="bg-background px-2 py-0.5 rounded font-mono whitespace-nowrap">''기울임''</code>
                    <span className="text-muted-foreground">→ <em>기울임</em></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <code className="bg-background px-2 py-0.5 rounded font-mono whitespace-nowrap">--취소선--</code>
                    <span className="text-muted-foreground">→ <s>취소선</s></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <code className="bg-background px-2 py-0.5 rounded font-mono whitespace-nowrap">__밑줄__</code>
                    <span className="text-muted-foreground">→ <u>밑줄</u></span>
                  </li>
                  <li className="flex items-start gap-2">
                    <code className="bg-background px-2 py-0.5 rounded font-mono">{'{{{코드}}}'}</code>
                    <span className="text-muted-foreground">→ <code>코드</code></span>
                  </li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-foreground mb-2">제목</h4>
                <ul className="space-y-1.5 text-xs">
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">= 제목 1 =</code></li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">== 제목 2 ==</code></li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">=== 제목 3 ===</code></li>
                  <li className="text-muted-foreground">최대 6단계까지</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-foreground mb-2">링크</h4>
                <ul className="space-y-1.5 text-xs">
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">[[문서]]</code> - 내부 링크</li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">[[문서|표시텍스트]]</code></li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">[[분류:카테고리]]</code> - 분류</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-foreground mb-2">리스트</h4>
                <ul className="space-y-1.5 text-xs">
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">* 항목</code> - 점 리스트</li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">1. 항목</code> - 번호 리스트</li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono"> * 하위항목</code> - 들여쓰기</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-foreground mb-2">테이블</h4>
                <ul className="space-y-1.5 text-xs">
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">||헤더1||헤더2||</code></li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">||데이터1||데이터2||</code></li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">||&lt;-2&gt;병합||</code> - 가로 병합</li>
                </ul>
              </div>

              <div>
                <h4 className="font-bold text-foreground mb-2">기타</h4>
                <ul className="space-y-1.5 text-xs">
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">[br]</code> - 줄바꿈</li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">[목차]</code> - 목차 삽입</li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">[* 각주]</code> - 각주</li>
                  <li><code className="bg-background px-2 py-0.5 rounded font-mono">----</code> - 수평선</li>
                </ul>
              </div>
            </div>
          </div>
        </details>

        {/* Warning Box */}
        {formData.is_protected && (
          <div className="border-2 border-yellow-500 bg-yellow-50 dark:bg-yellow-950/20 rounded p-3">
            <p className="text-sm text-yellow-800 dark:text-yellow-200">
              ⚠️ 이 문서는 <strong>보호된 문서</strong>로 설정됩니다. 일반 사용자는 편집할 수 없습니다.
            </p>
          </div>
        )}
      </form>
    </div>
  )
}

export default WikiEditor

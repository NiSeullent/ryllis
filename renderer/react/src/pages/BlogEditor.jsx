import { useState, useEffect } from 'react'
import { useParams, useNavigate, Link } from 'react-router-dom'
import { renderNamumark } from '../utils/namumark'
import { blogAPI } from '../utils/api'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'

function BlogEditor() {
  const { id } = useParams()
  const navigate = useNavigate()
  const { isAuthenticated, user } = useAuth()
  const isEdit = !!id

  const [formData, setFormData] = useState({
    title: '',
    content: '',
    category: '',
    tags: '',
    is_published: false
  })
  const [preview, setPreview] = useState(false)
  const [saving, setSaving] = useState(false)
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)
  const [postAuthor, setPostAuthor] = useState(null)

  // 권한 체크
  useEffect(() => {
    if (!isAuthenticated) {
      alert('로그인이 필요합니다.')
      navigate('/login')
    }
  }, [isAuthenticated, navigate])

  useEffect(() => {
    const fetchPost = async () => {
      if (!isEdit) return

      try {
        setLoading(true)
        setError(null)
        const post = await blogAPI.get(id)
        
        // 수정 권한 체크: 작성자 본인 또는 관리자/중재자만 가능
        if (post.author !== user?.username && user?.role !== 'admin' && user?.role !== 'moderator') {
          alert('이 글을 수정할 권한이 없습니다.')
          navigate(`/blog/${id}`)
          return
        }
        
        setPostAuthor(post.author)
        setFormData({
          title: post.title,
          content: post.content,
          category: post.category || '',
          tags: post.tags ? post.tags.join(', ') : '',
          is_published: post.is_published
        })
      } catch (err) {
        console.error('포스트 로드 실패:', err)
        setError(err.message)
      } finally {
        setLoading(false)
      }
    }

    fetchPost()
  }, [isEdit, id, user, navigate])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    setSaving(true)

    try {
      const tagsArray = formData.tags.split(',').map(t => t.trim()).filter(Boolean)
      
      // 작성자 결정: 로그인한 사용자만 블로그 작성 가능
      if (!user?.username) {
        alert('블로그를 작성하려면 로그인이 필요합니다.')
        navigate('/login')
        return
      }
      
      const postData = {
        title: formData.title,
        content: formData.content,
        category: formData.category,
        tags: tagsArray,
        author: user.username,
        is_published: formData.is_published
      }

      if (isEdit) {
        postData.id = parseInt(id)
        await blogAPI.update(postData)
        alert('포스트가 수정되었습니다.')
        navigate(`/blog/${id}`)
      } else {
        const newPost = await blogAPI.create(postData)
        alert('포스트가 작성되었습니다.')
        navigate(`/blog/${newPost.id}`)
      }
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
            <p className="text-destructive font-bold">포스트를 불러올 수 없습니다</p>
            <p className="text-sm text-muted-foreground">{error}</p>
            <Button asChild variant="secondary">
              <Link to="/blog">목록으로 돌아가기</Link>
            </Button>
          </CardContent>
        </Card>
      </div>
    )
  }

  return (
    <div className="p-6 max-w-6xl mx-auto space-y-4">
      {/* Header */}
      <div className="flex justify-between items-center">
        <h1 className="text-3xl font-bold text-foreground">
          {isEdit ? '블로그 포스트 수정' : '새 블로그 포스트'}
        </h1>
        <div className="flex gap-2">
          <Button
            type="button"
            variant={preview ? 'default' : 'outline'}
            onClick={() => setPreview(!preview)}
          >
            {preview ? '✏️ 편집' : '👁️ 미리보기'}
          </Button>
          <Button asChild variant="outline">
            <Link to="/blog">취소</Link>
          </Button>
        </div>
      </div>

      {/* Form */}
      <form onSubmit={handleSubmit} className="space-y-4">
        {!preview ? (
          <>
            {/* Title */}
            <Card className="border-2">
              <CardHeader className="border-b-2 bg-muted/30">
                <CardTitle className="text-sm">제목</CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <Input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  placeholder="포스트 제목을 입력하세요"
                  className="text-lg"
                />
              </CardContent>
            </Card>

            {/* Category & Tags */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <Card className="border-2">
                <CardHeader className="border-b-2 bg-muted/30">
                  <CardTitle className="text-sm">카테고리</CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <Input
                    type="text"
                    name="category"
                    value={formData.category}
                    onChange={handleChange}
                    placeholder="예: 튜토리얼"
                  />
                </CardContent>
              </Card>

              <Card className="border-2">
                <CardHeader className="border-b-2 bg-muted/30">
                  <CardTitle className="text-sm">태그 (쉼표로 구분)</CardTitle>
                </CardHeader>
                <CardContent className="pt-4">
                  <Input
                    type="text"
                    name="tags"
                    value={formData.tags}
                    onChange={handleChange}
                    placeholder="예: tutorial, markdown"
                  />
                </CardContent>
              </Card>
            </div>

            {/* Content */}
            <Card className="border-2">
              <CardHeader className="border-b-2 bg-muted/30">
                <CardTitle className="text-sm">내용 (나무마크 지원)</CardTitle>
              </CardHeader>
              <CardContent className="pt-4">
                <textarea
                  name="content"
                  value={formData.content}
                  onChange={handleChange}
                  required
                  rows={20}
                  placeholder="나무마크 형식으로 작성하세요&#10;&#10;= 제목 =&#10;== 부제목 ==&#10;'''굵게''' ''기울임'' [[링크]]"
                  className="w-full px-3 py-2 border-2 border-input rounded-md bg-background text-sm font-mono focus:outline-none focus:ring-2 focus:ring-ring resize-vertical"
                />
              </CardContent>
            </Card>

            {/* Options */}
            <Card className="border-2">
              <CardContent className="py-4">
                <label className="flex items-center gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    name="is_published"
                    checked={formData.is_published}
                    onChange={handleChange}
                    className="w-4 h-4"
                  />
                  <span className="text-sm font-medium">발행하기</span>
                </label>
              </CardContent>
            </Card>
          </>
        ) : (
          /* Preview */
          <Card className="border-2">
            <CardHeader className="border-b-2 bg-muted/30">
              <CardTitle className="text-2xl">{formData.title || '제목 없음'}</CardTitle>
              <div className="flex flex-wrap gap-2 mt-3">
                {formData.category && <Badge>{formData.category}</Badge>}
                {formData.tags.split(',').filter(t => t.trim()).map((tag, i) => (
                  <Badge key={i} variant="outline" className="text-xs">
                    #{tag.trim()}
                  </Badge>
                ))}
              </div>
            </CardHeader>
            <CardContent className="pt-6">
              <article
                className="namumark-content max-w-none"
                dangerouslySetInnerHTML={{ __html: renderNamumark(formData.content || "''내용 없음''") }}
              />
            </CardContent>
          </Card>
        )}

        {/* Submit */}
        <Card className="border-2 bg-muted/30">
          <CardContent className="py-4 flex justify-center">
            <Button
              type="submit"
              size="lg"
              disabled={saving}
              className="px-12"
            >
              {saving ? '저장 중...' : (isEdit ? '수정 완료' : '포스트 작성')}
            </Button>
          </CardContent>
        </Card>
      </form>
    </div>
  )
}

export default BlogEditor

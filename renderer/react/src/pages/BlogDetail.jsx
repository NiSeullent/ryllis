import { useParams, Link, useNavigate } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { renderNamumark } from '../utils/namumark'
import { blogAPI, formatDate } from '../utils/api'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import RightSidebar from '@/components/RightSidebar'

function BlogDetail({ initialPost = null, error: initialError = null }) {
  const { id } = useParams()
  const navigate = useNavigate()
  const { user } = useAuth()
  const [post, setPost] = useState(initialPost)
  const [error, setError] = useState(initialError)
  const [isClient, setIsClient] = useState(false)
  const [loading, setLoading] = useState(!initialPost && !initialError)
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false)

  useEffect(() => {
    setIsClient(true)
    
    // 초기 데이터가 없으면 fetch
    if (!initialPost && !initialError) {
      const fetchPost = async () => {
        try {
          setLoading(true)
          const data = await blogAPI.get(id)
          setPost(data)
          setError(null)
        } catch (err) {
          console.error('블로그 포스트 로드 실패:', err)
          setError(err.message)
        } finally {
          setLoading(false)
        }
      }

      fetchPost()
    } else {
      setLoading(false)
    }
  }, [id, initialPost, initialError])

  const handleDelete = async () => {
    if (!confirm('정말로 이 포스트를 삭제하시겠습니까?')) {
      return
    }

    try {
      await blogAPI.delete(id)
      alert('포스트가 삭제되었습니다.')
      navigate('/blog')
    } catch (err) {
      alert(`삭제 실패: ${err.message}`)
    }
  }

  // 로딩 중 표시
  if (loading) {
    return (
      <div className="flex">
        <div className="flex-1 p-6">
          <div className="flex flex-col items-center justify-center py-24 space-y-6">
            <motion.div
              animate={{
                rotate: 360,
              }}
              transition={{
                duration: 1,
                repeat: Infinity,
                ease: "linear"
              }}
              className="text-6xl"
            >
              🌸
            </motion.div>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="text-lg text-muted-foreground"
            >
              블로그 포스트를 불러오는 중...
            </motion.p>
          </div>
        </div>
        <RightSidebar />
      </div>
    )
  }

  if (error || !post) {
    return (
      <div className="flex">
        <div className="flex-1 p-6">
          <Card className="border-destructive">
            <CardContent className="pt-6 space-y-4">
              <p className="text-destructive font-bold">포스트를 불러올 수 없습니다</p>
              <p className="text-sm text-muted-foreground">{error || '포스트를 찾을 수 없습니다.'}</p>
              <Button asChild variant="secondary">
                <Link to="/blog">목록으로 돌아가기</Link>
              </Button>
            </CardContent>
          </Card>
        </div>
        <RightSidebar />
      </div>
    )
  }

  return (
    <div className="flex relative">
      {/* Main Content */}
      <div className="flex-1 p-6 space-y-4">
        {/* Mobile Sidebar Toggle Button */}
        {isClient && (
          <button
            onClick={() => setRightSidebarOpen(true)}
            className="xl:hidden fixed bottom-6 right-6 w-14 h-14 bg-primary text-white rounded-full shadow-lg flex items-center justify-center z-30 hover:bg-primary/90 transition-colors"
            aria-label="사이드바 열기"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 5l7 7-7 7M5 5l7 7-7 7" />
            </svg>
          </button>
        )}
        {/* Breadcrumb */}
        <motion.nav
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3 }}
          className="text-sm text-muted-foreground"
        >
          <Link to="/" className="hover:text-primary">홈</Link>
          <span className="mx-2">/</span>
          <Link to="/blog" className="hover:text-primary">블로그</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">{post.title}</span>
        </motion.nav>

        {/* Post Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="border-2">
          <CardHeader className="border-b-2 bg-muted/30">
            <CardTitle className="text-2xl">{post.title}</CardTitle>
            <div className="flex flex-wrap gap-3 text-sm text-muted-foreground mt-3">
              <Badge>{post.category}</Badge>
              <span>작성자: {post.author}</span>
              <span>·</span>
              <span>{formatDate(post.created_at)}</span>
              <span>·</span>
              <span>조회 {post.view_count}</span>
            </div>
            {post.tags && post.tags.length > 0 && (
              <div className="flex flex-wrap gap-2 mt-3">
                {post.tags.map(tag => (
                  <Badge key={tag} variant="outline" className="text-xs">
                    #{tag}
                  </Badge>
                ))}
              </div>
            )}
          </CardHeader>
        </Card>
        </motion.div>

        {/* Post Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Card className="border-2">
          <CardContent className="pt-6">
            <article
              className="namumark-content max-w-none"
              dangerouslySetInnerHTML={{ __html: renderNamumark(post.content || '') }}
            />
          </CardContent>
        </Card>
        </motion.div>

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
        >
          <Card className="border-2">
          <CardContent className="py-4">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <Button asChild variant="outline">
                <Link to="/blog">목록으로</Link>
              </Button>
              {isClient && (user?.username === post.author || user?.role === 'admin' || user?.role === 'moderator') && (
                <div className="flex gap-2">
                  <Button asChild>
                    <Link to={`/blog/${post.id}/edit`}>수정</Link>
                  </Button>
                  <Button variant="destructive" onClick={handleDelete}>
                    삭제
                  </Button>
                </div>
              )}
            </div>
          </CardContent>
        </Card>
        </motion.div>
      </div>

      {/* Right Sidebar */}
      {isClient && (
        <RightSidebar 
          isOpen={rightSidebarOpen}
          onClose={() => setRightSidebarOpen(false)}
        />
      )}
    </div>
  )
}

export default BlogDetail

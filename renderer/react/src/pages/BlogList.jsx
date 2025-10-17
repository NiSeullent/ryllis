import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { blogAPI, formatDate } from '../utils/api'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import RightSidebar from '@/components/RightSidebar'

function BlogList({ initialPosts = [], error: initialError = null }) {
  const { isAuthenticated } = useAuth()
  const [posts, setPosts] = useState(initialPosts)
  const [error, setError] = useState(initialError)
  const [filter, setFilter] = useState('all')
  const [isClient, setIsClient] = useState(false)
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false)

  useEffect(() => {
    setIsClient(true)
    
    // 초기 데이터가 없으면 fetch
    if (initialPosts.length === 0 && !initialError) {
      const fetchPosts = async () => {
        try {
          const data = await blogAPI.list(50, 0)
          setPosts(data || [])
        } catch (err) {
          console.error('블로그 목록 로드 실패:', err)
          setError(err.message)
        }
      }

      fetchPosts()
    }
  }, [initialPosts, initialError])

  const categories = ['all', ...new Set(posts.map(p => p.category))]
  const filteredPosts = filter === 'all' ? posts : posts.filter(p => p.category === filter)

  if (error) {
    return (
      <div className="flex">
        <div className="flex-1 p-6">
          <Card className="border-destructive">
            <CardContent className="pt-6">
              <p className="text-destructive font-medium mb-2">블로그 목록을 불러오는 중 오류가 발생했습니다.</p>
              <p className="text-sm text-muted-foreground mb-4">{error}</p>
              <Button onClick={() => window.location.reload()}>새로고침</Button>
            </CardContent>
          </Card>
        </div>
        <RightSidebar recentPosts={[]} />
      </div>
    )
  }

  return (
    <div className="flex relative">
      {/* Main Content */}
      <div className="flex-1 p-6 space-y-6">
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
        {/* Header */}
        <div className="flex justify-between items-center flex-wrap gap-4">
          <h1 className="text-4xl font-bold text-foreground flex items-center gap-2">
            <span>📝</span> 블로그
          </h1>
          {isClient && isAuthenticated  && (
            <Button asChild>
              <Link to="/blog/new">새 포스트 작성</Link>
            </Button>
          )}
        </div>

        {/* Filter Bar */}
        <div className="flex gap-2 flex-wrap">
          {categories.map(cat => (
            <Button
              key={cat}
              variant={filter === cat ? 'default' : 'outline'}
              onClick={() => setFilter(cat)}
              size="sm"
            >
              {cat === 'all' ? '전체' : cat}
            </Button>
          ))}
        </div>

        {/* Posts Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {filteredPosts.map((post, index) => (
            <motion.div
              key={post.id}
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              transition={{ duration: 0.3, delay: index * 0.05 }}
            >
              <Card className="border-2 hover:border-primary transition-colors">
                <Link to={`/blog/${post.id}`}>
                <CardContent className="p-6 space-y-3">
                  <h2 className="text-xl font-bold text-foreground line-clamp-2 hover:text-primary transition-colors">
                    {post.title}
                  </h2>
                  <p className="text-sm text-muted-foreground line-clamp-3">
                    {post.content.substring(0, 150).replace(/[#*_\[\]]/g, '')}...
                  </p>
                  <div className="flex flex-wrap gap-2 items-center text-sm text-muted-foreground">
                    <Badge>{post.category}</Badge>
                    <span>작성자: {post.author}</span>
                    <span>·</span>
                    <span>조회: {post.view_count}</span>
                  </div>
                  {post.tags && post.tags.length > 0 && (
                    <div className="flex flex-wrap gap-2">
                      {post.tags.map(tag => (
                        <Badge key={tag} variant="outline" className="text-xs">
                          #{tag}
                        </Badge>
                      ))}
                    </div>
                  )}
                  <div className="text-xs text-muted-foreground pt-2 border-t">
                  {formatDate(post.created_at)}
                </div>
              </CardContent>
            </Link>
              </Card>
            </motion.div>
          ))}
        </div>

        {filteredPosts.length === 0 && (
          <Card>
            <CardContent className="py-12 text-center">
              <p className="text-muted-foreground">포스트가 없습니다.</p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right Sidebar */}
      {isClient && (
        <RightSidebar 
          recentPosts={posts}
          isOpen={rightSidebarOpen}
          onClose={() => setRightSidebarOpen(false)}
        />
      )}
    </div>
  )
}

export default BlogList

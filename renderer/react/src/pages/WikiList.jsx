import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { wikiAPI, formatDate } from '../utils/api'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import RightSidebar from '@/components/RightSidebar'

function WikiList({ initialPages = [], error: initialError = null }) {
  const { isAuthenticated } = useAuth()
  const [pages, setPages] = useState(initialPages)
  const [error, setError] = useState(initialError)
  const [sortBy, setSortBy] = useState('views')
  const [isClient, setIsClient] = useState(false)
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false)

  useEffect(() => {
    setIsClient(true)
    
    // 초기 데이터가 없으면 fetch
    if (initialPages.length === 0 && !initialError) {
      const fetchPages = async () => {
        try {
          const data = await wikiAPI.list(100, 0)
          setPages(data || [])
        } catch (err) {
          console.error('위키 목록 로드 실패:', err)
          setError(err.message)
        }
      }

      fetchPages()
    }
  }, [initialPages, initialError])

  const sortedPages = [...pages].sort((a, b) => {
    if (sortBy === 'updated') {
      return new Date(b.updated_at) - new Date(a.updated_at)
    } else if (sortBy === 'views') {
      return b.view_count - a.view_count
    } else if (sortBy === 'title') {
      return a.title.localeCompare(b.title)
    }
    return 0
  })

  if (error) {
    return (
      <div className="flex">
        <div className="flex-1 p-6">
          <Card className="border-destructive">
            <CardContent className="pt-6">
              <p className="text-destructive font-medium mb-2">위키 목록을 불러오는 중 오류가 발생했습니다.</p>
              <p className="text-sm text-muted-foreground mb-4">{error}</p>
              <Button onClick={() => window.location.reload()}>새로고침</Button>
            </CardContent>
          </Card>
        </div>
        <RightSidebar recentWiki={[]} />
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
          <span>📚</span> 위키
        </h1>
        {isClient && isAuthenticated  && (
          <Button asChild variant="secondary">
            <Link to="/wiki/new">새 문서 작성</Link>
          </Button>
        )}
      </div>

      {/* Sort Options */}
      <div className="flex gap-2 flex-wrap">
        <Button
          variant={sortBy === 'updated' ? 'default' : 'outline'}
          onClick={() => setSortBy('updated')}
          size="sm"
        >
          최근 수정
        </Button>
        <Button
          variant={sortBy === 'views' ? 'default' : 'outline'}
          onClick={() => setSortBy('views')}
          size="sm"
        >
          조회수
        </Button>
        <Button
          variant={sortBy === 'title' ? 'default' : 'outline'}
          onClick={() => setSortBy('title')}
          size="sm"
        >
          제목순
        </Button>
      </div>

      {/* Pages List */}
      <div className="space-y-3">
        {sortedPages.map((page, index) => (
          <motion.div
            key={page.id}
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.3, delay: index * 0.05 }}
          >
            <Card className="border-2 hover:border-secondary transition-colors">
              <Link to={`/wiki/${page.slug}`}>
              <CardContent className="p-6">
                <div className="flex justify-between items-start gap-4">
                  {/* 조회수 기준 정렬 시 순위 표시 */}
                  {sortBy === 'views' && (
                    <div className="flex-shrink-0">
                      <div className={`
                        w-12 h-12 rounded-lg flex items-center justify-center font-bold text-lg
                        ${index === 0 ? 'bg-yellow-500 text-white' : 
                          index === 1 ? 'bg-gray-400 text-white' : 
                          index === 2 ? 'bg-orange-600 text-white' : 
                          'bg-muted text-muted-foreground'}
                      `}>
                        {index === 0 ? '🥇' : index === 1 ? '🥈' : index === 2 ? '🥉' : index + 1}
                      </div>
                    </div>
                  )}
                  <div className="flex-1">
                    <h2 className="text-xl font-bold text-foreground mb-2 hover:text-secondary transition-colors">
                      {page.title}
                    </h2>
                    {page.summary && (
                      <p className="text-sm text-muted-foreground line-clamp-2 mb-3">
                        {page.summary}
                      </p>
                    )}
                    <div className="flex flex-wrap gap-3 text-sm text-muted-foreground">
                      <span>수정: {formatDate(page.updated_at)}</span>
                      <span>·</span>
                      <span className={sortBy === 'views' ? 'font-bold text-foreground' : ''}>
                        조회: {page.view_count.toLocaleString()}
                      </span>
                      {page.category && (
                        <>
                          <span>·</span>
                          <Badge variant="secondary">{page.category}</Badge>
                        </>
                      )}
                    </div>
                  </div>
                </div>
              </CardContent>
            </Link>
            </Card>
          </motion.div>
        ))}
      </div>

      {sortedPages.length === 0 && (
        <Card>
          <CardContent className="py-12 text-center">
            <p className="text-muted-foreground mb-4">위키 문서가 없습니다.</p>
            {isClient && isAuthenticated  && (
              <Button asChild variant="secondary">
                <Link to="/wiki/new">첫 문서 작성하기</Link>
              </Button>
            )}
          </CardContent>
        </Card>
      )}
      </div>

      {/* Right Sidebar */}
      {isClient && (
        <RightSidebar 
          recentWiki={pages}
          isOpen={rightSidebarOpen}
          onClose={() => setRightSidebarOpen(false)}
        />
      )}
    </div>
  )
}

export default WikiList

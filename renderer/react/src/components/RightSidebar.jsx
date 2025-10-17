import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { motion, AnimatePresence } from 'framer-motion'
import { searchAPI } from '../utils/api'
import { Card, CardContent, CardHeader, CardTitle } from './ui/card'
import { Badge } from './ui/badge'

function RightSidebar({ recentPosts = [], recentWiki = [], isOpen = false, onClose = () => {} }) {
  const [popularSearches, setPopularSearches] = useState([])
  const [searchLoading, setSearchLoading] = useState(true)
  const [isMobile, setIsMobile] = useState(false)

  // 모바일 감지
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1280) // xl breakpoint
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  useEffect(() => {
    const fetchPopularSearches = async () => {
      try {
        setSearchLoading(true)
        const data = await searchAPI.popular(10)
        setPopularSearches(data || [])
      } catch (err) {
        console.error('인기 검색어 로드 실패:', err)
        setPopularSearches([])
      } finally {
        setSearchLoading(false)
      }
    }

    fetchPopularSearches()
  }, [])

  // ESC 키로 모바일 사이드바 닫기
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen && isMobile) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isOpen, isMobile, onClose])

  // 데스크탑: 일반 사이드바
  if (!isMobile) {
    return (
      <aside className="hidden xl:block w-64 border-l-2 border-border p-4 space-y-4 overflow-y-auto">
        {renderSidebarContent()}
      </aside>
    )
  }

  // 모바일: 오버레이 사이드바
  return (
    <AnimatePresence>
      {isOpen && (
        <>
          {/* Overlay */}
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2 }}
            className="fixed inset-0 bg-black/50 z-40"
            onClick={onClose}
          />
          
          {/* Sidebar */}
          <motion.aside
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed top-0 right-0 h-full w-80 bg-background border-l-2 border-border p-4 space-y-4 overflow-y-auto z-50 shadow-2xl"
          >
            {/* 닫기 버튼 */}
            <div className="flex justify-between items-center mb-2">
              <h2 className="font-bold text-lg">사이드바</h2>
              <button
                onClick={onClose}
                className="p-2 hover:bg-accent rounded transition-colors"
                aria-label="닫기"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>
            {renderSidebarContent()}
          </motion.aside>
        </>
      )}
    </AnimatePresence>
  )

  function renderSidebarContent() {
    return (
      <>
      {/* 실시간 검색어 */}
      <Card className="border-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center gap-1">
            <span>🔥</span> 
            <span>실시간 검색어</span>
            {!searchLoading && popularSearches.length > 0 && (
              <Badge variant="secondary" className="text-xs ml-auto">LIVE</Badge>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {searchLoading ? (
            <p className="text-xs text-muted-foreground text-center py-2">로딩 중...</p>
          ) : popularSearches.length === 0 ? (
            <p className="text-xs text-muted-foreground text-center py-2">
              검색어 데이터 부족
              <br />
              <span className="text-[10px]">(10회 이상 검색 필요)</span>
            </p>
          ) : (
            popularSearches.map((search, index) => (
              <Link 
                key={search.query} 
                to={`/search?q=${encodeURIComponent(search.query)}`}
                className="flex items-center gap-2 text-sm hover:text-primary transition-colors group"
              >
                <Badge 
                  variant="outline" 
                  className={`w-6 h-6 flex items-center justify-center p-0 text-xs font-bold ${
                    index === 0 ? 'bg-red-500 text-white border-red-500' :
                    index === 1 ? 'bg-orange-500 text-white border-orange-500' :
                    index === 2 ? 'bg-yellow-500 text-white border-yellow-500' :
                    ''
                  }`}
                >
                  {index + 1}
                </Badge>
                <span className="flex-1 line-clamp-1 group-hover:font-medium">{search.query}</span>
                <span className="text-xs text-muted-foreground">{search.search_count}</span>
              </Link>
            ))
          )}
        </CardContent>
      </Card>

      {/* 최근 변경 */}
      <Card className="border-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center justify-between">
            <span>📝 최근 변경</span>
            <Link to="/blog" className="text-xs text-primary hover:underline">더보기</Link>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {recentPosts.slice(0, 5).map(post => (
            <Link 
              key={post.id} 
              to={`/blog/${post.id}`}
              className="block text-sm hover:text-primary transition-colors line-clamp-1"
            >
              {post.title}
            </Link>
          ))}
          {recentPosts.length === 0 && (
            <p className="text-xs text-muted-foreground">최근 글이 없습니다</p>
          )}
        </CardContent>
      </Card>

      {/* 최근 토론 */}
      <Card className="border-2">
        <CardHeader className="pb-3">
          <CardTitle className="text-sm flex items-center justify-between">
            <span>💬 최근 위키</span>
            <Link to="/wiki" className="text-xs text-primary hover:underline">더보기</Link>
          </CardTitle>
        </CardHeader>
        <CardContent className="space-y-2">
          {recentWiki.slice(0, 5).map(page => (
            <Link 
              key={page.id} 
              to={`/wiki/${page.slug}`}
              className="block text-sm hover:text-primary transition-colors line-clamp-1"
            >
              {page.title}
            </Link>
          ))}
          {recentWiki.length === 0 && (
            <p className="text-xs text-muted-foreground">최근 위키가 없습니다</p>
          )}
        </CardContent>
      </Card>

      {/* 정보 */}
      <Card className="border-2 bg-muted/50">
        <CardContent className="pt-4 text-xs text-muted-foreground space-y-1">
          <p>📊 전체 글: 0개</p>
          <p>📚 위키: 0개</p>
          <p>👥 활성 사용자: 0명</p>
        </CardContent>
      </Card>
      </>
    )
  }
}

export default RightSidebar


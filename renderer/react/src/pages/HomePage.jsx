// HomePage = FrontPage Wiki Document
import { Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { wikiAPI, recentAPI } from '../utils/api'
import { renderNamumark } from '../utils/namumark'
import { useAuth } from '@/contexts/AuthContext'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import RightSidebar from '@/components/RightSidebar'
import { Button } from '@/components/ui/button'
import { Badge } from '@/components/ui/badge'

const FRONTPAGE_SLUG = 'welcome'

const FALLBACK_CONTENT = `= Nyase Note에 오신 것을 환영합니다 =

'''Nyase Note'''는 지식을 공유하는, 비교적 자유를 추구하는 위키입니다.

== 주요 기능 ==
* '''블로그''' — 아름다운 글을 작성하고 공유하세요
* '''위키''' — 체계적인 문서를 만드세요
* '''통합 검색''' — 블로그와 위키를 한번에 검색
* '''태그 시스템''' — 태그로 콘텐츠를 분류하고 찾기

----

== 시작하기 ==
* [[시작하기]] — 위키 사용 가이드
* [[도움말]] — 나무마크 문법 안내
* [[정책]] — 편집 규칙과 운영 원칙

----

== 최근 활동 ==
* [[블로그]] — 최신 블로그 글 보기
* [[위키]] — 최근 수정된 문서
* [[검색]] — 원하는 내용 찾기

----

[[분류:대문]]`

// HomePage는 FrontPage 위키 문서를 렌더링
function HomePage({ initialPage = null, error: initialError = null }) {
  const [page, setPage] = useState(initialPage)
  const [error, setError] = useState(initialError)
  const [isClient, setIsClient] = useState(false)
  const [useFallback, setUseFallback] = useState(!initialPage)
  const [canEdit, setCanEdit] = useState(false)
  const [recentPosts, setRecentPosts] = useState([])
  const [recentWiki, setRecentWiki] = useState([])
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false)

  useEffect(() => {
    setIsClient(true)
    
    // 클라이언트에서 로그인 상태 확인
    const token = localStorage.getItem('token')
    if (token) {
      setCanEdit(true)
    }
    
    // 초기 데이터가 없으면 fetch
    if (!initialPage && !initialError) {
      const fetchFrontPage = async () => {
        try {
          const data = await wikiAPI.get(FRONTPAGE_SLUG)
          setPage(data)
          setUseFallback(false)
        } catch (err) {
          console.log('FrontPage not found, using fallback')
          setUseFallback(true)
        }
      }

      fetchFrontPage()
    }

    // 최근 블로그/위키 데이터 가져오기
    const fetchRecentData = async () => {
      try {
        const [postsData, wikiData] = await Promise.all([
          recentAPI.posts().catch(() => []),
          recentAPI.wiki().catch(() => [])
        ])
        setRecentPosts(postsData || [])
        setRecentWiki(wikiData || [])
      } catch (err) {
        console.log('Failed to fetch recent data:', err)
      }
    }

    fetchRecentData()
  }, [initialPage, initialError])

  // 렌더링할 콘텐츠 결정
  const content = useFallback || !page ? FALLBACK_CONTENT : page.content
  const title = useFallback || !page ? 'Nyase Note' : page.title
  const processedContent = renderNamumark(content)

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
        {/* Wiki Document Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="border-2">
          <CardHeader className="border-b-2 bg-muted/30">
            <div className="flex items-start justify-between gap-4">
              <CardTitle className="text-3xl flex items-center gap-2">
                <span className="text-4xl">🌸</span>
                {title}
              </CardTitle>
              {/* SSR 호환: 클라이언트에서만 편집 버튼 표시 */}
              {isClient && canEdit && (
                <Button asChild variant="outline" size="sm">
                  <Link to={`/wiki/${FRONTPAGE_SLUG}/edit`}>
                    ✏️ 대문 편집
                  </Link>
                </Button>
              )}
            </div>
            {!useFallback && page && (
              <div className="flex gap-3 text-sm text-muted-foreground mt-3">
                <Badge variant="secondary">v{page.version}</Badge>
                <span>최종 편집: {page.editor}</span>
              </div>
            )}
          </CardHeader>
        </Card>
        </motion.div>

        {/* Wiki Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.1 }}
        >
          <Card className="border-2">
          <CardContent className="pt-6">
            <article
              className="namumark-content max-w-none"
              dangerouslySetInnerHTML={{ __html: processedContent }}
            />
          </CardContent>
        </Card>
        </motion.div>

        {/* Create FrontPage Notice */}
        {useFallback && isClient && canEdit && (
          <Card className="border-2 border-yellow-500 bg-yellow-50 dark:bg-yellow-950/20">
            <CardContent className="py-4">
              <p className="text-sm text-yellow-800 dark:text-yellow-200">
                💡 위 내용은 기본 대문입니다. 
                <Link to={`/wiki/${FRONTPAGE_SLUG}/edit`} className="font-bold underline ml-1">
                  FrontPage 문서를 만들어
                </Link> 
                대문을 커스터마이징하세요!
              </p>
            </CardContent>
          </Card>
        )}
      </div>

      {/* Right Sidebar */}
      {isClient && (
        <RightSidebar 
          recentPosts={recentPosts} 
          recentWiki={recentWiki}
          isOpen={rightSidebarOpen}
          onClose={() => setRightSidebarOpen(false)}
        />
      )}
    </div>
  )
}

export default HomePage

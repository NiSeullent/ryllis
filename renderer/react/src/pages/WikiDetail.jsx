import { useParams, Link } from 'react-router-dom'
import { useState, useEffect } from 'react'
import { motion } from 'framer-motion'
import { renderNamumark } from '../utils/namumark'
import { wikiAPI, wikiUtilAPI, formatDateTime } from '../utils/api'
import { useAuth } from '@/contexts/AuthContext'
import { Button } from '@/components/ui/button'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import RightSidebar from '@/components/RightSidebar'

function WikiDetail({ initialPage = null, error: initialError = null }) {
  const { slug } = useParams()
  const { isAuthenticated, user } = useAuth()
  const [page, setPage] = useState(initialPage)
  const [history, setHistory] = useState([])
  const [error, setError] = useState(initialError)
  const [showHistory, setShowHistory] = useState(false)
  const [historyLoading, setHistoryLoading] = useState(false)
  const [isClient, setIsClient] = useState(false)
  const [titleSlugMap, setTitleSlugMap] = useState({})
  const [loading, setLoading] = useState(!initialPage && !initialError)
  const [rightSidebarOpen, setRightSidebarOpen] = useState(false)

  useEffect(() => {
    setIsClient(true)
    
    // 초기 데이터가 없으면 fetch
    if (!initialPage && !initialError) {
      const fetchPage = async () => {
        try {
          setLoading(true)
          const data = await wikiAPI.get(slug)
          setPage(data)
          setError(null)
        } catch (err) {
          console.error('위키 페이지 로드 실패:', err)
          setError(err.message)
        } finally {
          setLoading(false)
        }
      }

      fetchPage()
    } else {
      setLoading(false)
    }
  }, [slug, initialPage, initialError])

  // 제목 링크를 slug로 변환하기 위한 매핑 조회
  useEffect(() => {
    const fetchTitleSlugMap = async () => {
      if (!page) return

      try {
        // 콘텐츠에서 [[제목]] 패턴 추출
        const linkPattern = /\[\[([^\]|]+)(?:\|[^\]]+)?\]\]/g
        const titles = []
        let match

        while ((match = linkPattern.exec(page.content)) !== null) {
          const title = match[1].trim()
          // 외부 링크, 파일, 분류 제외
          if (!title.startsWith('http') && 
              !title.startsWith('파일:') && 
              !title.startsWith('분류:')) {
            titles.push(title)
          }
        }

        if (titles.length > 0) {
          // 중복 제거
          const uniqueTitles = [...new Set(titles)]
          const mapping = await wikiUtilAPI.titleToSlug(uniqueTitles)
          setTitleSlugMap(mapping || {})
        }
      } catch (err) {
        console.error('제목-slug 매핑 조회 실패:', err)
      }
    }

    fetchTitleSlugMap()
  }, [page])

  useEffect(() => {
    const fetchHistory = async () => {
      if (!showHistory || !page) return

      try {
        setHistoryLoading(true)
        const data = await wikiAPI.history(page.id, 20)
        setHistory(data || [])
      } catch (err) {
        console.error('히스토리 로드 실패:', err)
      } finally {
        setHistoryLoading(false)
      }
    }

    fetchHistory()
  }, [showHistory, page])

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
              📄
            </motion.div>
            <motion.p
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              transition={{ duration: 0.5 }}
              className="text-lg text-muted-foreground"
            >
              위키 문서를 불러오는 중...
            </motion.p>
          </div>
        </div>
        <RightSidebar />
      </div>
    )
  }

  if (error || !page) {
    return (
      <div className="flex">
        <div className="flex-1 p-6">
          <Card className="border-2">
            <CardContent className="py-12 text-center space-y-4">
              <h1 className="text-2xl font-bold">문서를 찾을 수 없습니다</h1>
              <p className="text-muted-foreground">"{slug}" 문서가 존재하지 않습니다.</p>
              {error && <p className="text-sm text-destructive">{error}</p>}
              <div className="flex gap-3 justify-center pt-4">
                <Button asChild variant="outline">
                  <Link to="/wiki">위키 목록</Link>
                </Button>
                <Button asChild variant="secondary">
                  <Link to={`/wiki/new?slug=${slug}`}>이 문서 만들기</Link>
                </Button>
              </div>
            </CardContent>
          </Card>
        </div>
        <RightSidebar />
      </div>
    )
  }

  // 나무마크 파서로 컨텐츠 렌더링 (제목-slug 매핑 전달)
  const processedContent = renderNamumark(page.content, titleSlugMap)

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
          <Link to="/wiki" className="hover:text-primary">위키</Link>
          <span className="mx-2">/</span>
          <span className="text-foreground">{page.title}</span>
        </motion.nav>

        {/* Page Header */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4 }}
        >
          <Card className="border-2">
          <CardHeader className="border-b-2 bg-muted/30">
            <div className="flex items-start justify-between gap-4">
              <div className="flex-1">
                <CardTitle className="text-2xl flex items-center gap-2">
                  <span className="text-3xl">📄</span>
                  {page.title}
                </CardTitle>
                <div className="flex flex-wrap gap-3 text-sm text-muted-foreground mt-3">
                  <Badge variant="secondary">v{page.version}</Badge>
                  <span>최종 편집: {page.editor}</span>
                  <span>·</span>
                  <span>{formatDateTime(page.updated_at)}</span>
                  <span>·</span>
                  <span>조회 {page.view_count}</span>
                </div>
                {page.tags && page.tags.length > 0 && (
                  <div className="flex flex-wrap gap-2 mt-3">
                    {page.tags.map(tag => (
                      <Badge key={tag} variant="outline" className="text-xs">
                        #{tag}
                      </Badge>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </CardHeader>
        </Card>
        </motion.div>

        {/* Toolbar */}
        <motion.div
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.3, delay: 0.1 }}
          className="flex gap-2 flex-wrap"
        >
          <Button
            variant={showHistory ? 'default' : 'outline'}
            size="sm"
            onClick={() => setShowHistory(!showHistory)}
            disabled={!isClient}
          >
            📜 히스토리
          </Button>
          {isClient && (() => {
            // 보호 수준에 따른 편집 권한 체크
            const protectionLevel = page.protection_level || 'authenticated'
            
            if (protectionLevel === 'protected') {
              // 보호됨: 관리자/중재자만
              return (user?.role === 'admin' || user?.role === 'moderator') && (
                <Button asChild variant="outline" size="sm">
                  <Link to={`/wiki/${page.slug}/edit`}>✏️ 편집</Link>
                </Button>
              )
            } else if (protectionLevel === 'authenticated') {
              // 인증 필요: 로그인한 사용자
              return isAuthenticated && (
                <Button asChild variant="outline" size="sm">
                  <Link to={`/wiki/${page.slug}/edit`}>✏️ 편집</Link>
                </Button>
              )
            } else if (protectionLevel === 'open') {
              // 개방: 누구나
              return (
                <Button asChild variant="outline" size="sm">
                  <Link to={`/wiki/${page.slug}/edit`}>✏️ 편집</Link>
                </Button>
              )
            }
            return null
          })()}
        </motion.div>

        {/* History */}
        {showHistory && isClient && (
          <Card className="border-2">
            <CardHeader className="border-b-2 bg-muted/30">
              <CardTitle className="text-lg">문서 히스토리</CardTitle>
            </CardHeader>
            <CardContent className="pt-4">
              {historyLoading ? (
                <p className="text-sm text-muted-foreground text-center py-4">히스토리 로딩 중...</p>
              ) : history.length === 0 ? (
                <p className="text-sm text-muted-foreground text-center py-4">히스토리가 없습니다.</p>
              ) : (
                <div className="space-y-2">
                  {history.map(h => (
                    <div key={h.id} className="flex items-center gap-3 py-2 px-3 border-2 border-border rounded hover:bg-accent transition-colors">
                      <Badge variant="secondary" className="font-mono">
                        v{h.version}
                      </Badge>
                      <div className="flex-1 min-w-0">
                        <div className="font-medium text-sm">{h.editor}</div>
                        <div className="text-xs text-muted-foreground truncate">{h.comment}</div>
                        <div className="text-xs text-muted-foreground">{formatDateTime(h.created_at)}</div>
                      </div>
                      <Button size="sm" variant="outline">
                        복원
                      </Button>
                    </div>
                  ))}
                </div>
              )}
            </CardContent>
          </Card>
        )}

        {/* Wiki Content */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.2 }}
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

        {/* Actions */}
        <motion.div
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.4, delay: 0.3 }}
        >
          <Card className="border-2">
          <CardContent className="py-4">
            <div className="flex justify-between items-center flex-wrap gap-3">
              <div className="flex gap-2 items-center">
                <Button asChild variant="outline">
                  <Link to="/wiki">목록으로</Link>
                </Button>
                {/* 보호 수준 표시 */}
                {(() => {
                  const protectionLevel = page.protection_level || 'authenticated'
                  if (protectionLevel === 'protected') {
                    return <Badge variant="destructive" className="text-xs">🔐 보호됨</Badge>
                  } else if (protectionLevel === 'open') {
                    return <Badge variant="secondary" className="text-xs">🌐 개방</Badge>
                  }
                  return null
                })()}
              </div>
              {isClient && (() => {
                const protectionLevel = page.protection_level || 'authenticated'
                
                if (protectionLevel === 'protected') {
                  return (user?.role === 'admin' || user?.role === 'moderator') && (
                    <Button asChild variant="secondary">
                      <Link to={`/wiki/${page.slug}/edit`}>이 문서 편집</Link>
                    </Button>
                  )
                } else if (protectionLevel === 'authenticated') {
                  return isAuthenticated && (
                    <Button asChild variant="secondary">
                      <Link to={`/wiki/${page.slug}/edit`}>이 문서 편집</Link>
                    </Button>
                  )
                } else if (protectionLevel === 'open') {
                  return (
                    <Button asChild variant="secondary">
                      <Link to={`/wiki/${page.slug}/edit`}>이 문서 편집</Link>
                    </Button>
                  )
                }
                return null
              })()}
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

export default WikiDetail

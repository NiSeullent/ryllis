import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import { blogAPI, wikiAPI, formatDate } from '../utils/api'
import { Button } from './ui/button'
import { Input } from './ui/input'
import { Card, CardContent } from './ui/card'
import { Badge } from './ui/badge'

function SearchSidebar({ isOpen, onClose }) {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState({ blogs: [], wikis: [] })
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const navigate = useNavigate()

  const handleSearch = async (e) => {
    e.preventDefault()
    
    if (!query.trim()) {
      return
    }

    setLoading(true)
    setSearched(true)

    try {
      const [blogs, wikis] = await Promise.all([
        blogAPI.search(query).catch(() => []),
        wikiAPI.search(query).catch(() => [])
      ])
      
      setResults({
        blogs: blogs || [],
        wikis: wikis || []
      })
    } catch (err) {
      console.error('검색 오류:', err)
      setResults({ blogs: [], wikis: [] })
    } finally {
      setLoading(false)
    }
  }

  const handleViewAll = () => {
    navigate(`/search?q=${encodeURIComponent(query)}`)
    onClose()
  }

  const totalResults = results.blogs.length + results.wikis.length

  // ESC 키로 닫기
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && isOpen) {
        onClose()
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [isOpen, onClose])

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
          <motion.div
            initial={{ x: '100%' }}
            animate={{ x: 0 }}
            exit={{ x: '100%' }}
            transition={{ type: 'spring', damping: 30, stiffness: 300 }}
            className="fixed top-0 right-0 h-full w-full md:w-[500px] bg-background shadow-2xl z-50 overflow-hidden flex flex-col"
          >
        {/* Header */}
        <div className="flex items-center justify-between p-4 border-b-2 border-border bg-primary text-white">
          <h2 className="text-xl font-bold flex items-center gap-2">
            <span>🔍</span> 검색
          </h2>
          <button
            onClick={onClose}
            className="p-2 hover:bg-white/10 rounded transition-colors"
            aria-label="닫기"
          >
            <svg className="w-6 h-6" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Search Form */}
        <div className="p-4 border-b-2 border-border">
          <form onSubmit={handleSearch} className="flex gap-2">
            <Input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="검색어를 입력하세요..."
              className="flex-1"
              autoFocus
            />
            <Button type="submit" disabled={loading}>
              {loading ? '...' : '검색'}
            </Button>
          </form>
        </div>

        {/* Results */}
        <div className="flex-1 overflow-y-auto p-4 space-y-4">
          {loading && (
            <div className="text-center py-8">
              <p className="text-muted-foreground">검색 중...</p>
            </div>
          )}

          {searched && !loading && totalResults === 0 && (
            <Card>
              <CardContent className="py-8 text-center">
                <p className="text-muted-foreground">"{query}"에 대한 결과가 없습니다.</p>
              </CardContent>
            </Card>
          )}

          {searched && !loading && totalResults > 0 && (
            <>
              {/* Summary */}
              <div className="flex items-center justify-between">
                <p className="text-sm text-muted-foreground">
                  <span className="font-bold text-foreground">{totalResults}개</span>의 결과
                </p>
                <Button variant="link" size="sm" onClick={handleViewAll}>
                  모두 보기 →
                </Button>
              </div>

              {/* Blog Results */}
              {results.blogs.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3 }}
                  className="space-y-2"
                >
                  <h3 className="font-bold text-sm text-muted-foreground flex items-center gap-1">
                    <span>📝</span> 블로그 ({results.blogs.length})
                  </h3>
                  {results.blogs.slice(0, 3).map((post, index) => (
                    <motion.div
                      key={post.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                    >
                      <Link
                        to={`/blog/${post.id}`}
                        onClick={onClose}
                        className="block"
                      >
                        <Card className="border-2 hover:border-primary transition-colors">
                          <CardContent className="p-3 space-y-1">
                            <h4 className="font-bold text-sm line-clamp-1 hover:text-primary transition-colors">
                              {post.title}
                            </h4>
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {post.content.substring(0, 100).replace(/[#*_\[\]]/g, '')}...
                            </p>
                            <div className="flex gap-2 text-xs text-muted-foreground">
                              <Badge variant="outline" className="text-xs px-1 py-0">블로그</Badge>
                              <span>{post.author}</span>
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    </motion.div>
                  ))}
                  {results.blogs.length > 3 && (
                    <Button variant="ghost" size="sm" onClick={handleViewAll} className="w-full">
                      블로그 결과 {results.blogs.length - 3}개 더보기
                    </Button>
                  )}
                </motion.div>
              )}

              {/* Wiki Results */}
              {results.wikis.length > 0 && (
                <motion.div
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ duration: 0.3, delay: 0.1 }}
                  className="space-y-2"
                >
                  <h3 className="font-bold text-sm text-muted-foreground flex items-center gap-1">
                    <span>📚</span> 위키 ({results.wikis.length})
                  </h3>
                  {results.wikis.slice(0, 3).map((page, index) => (
                    <motion.div
                      key={page.id}
                      initial={{ opacity: 0, x: 20 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ duration: 0.2, delay: index * 0.05 }}
                    >
                      <Link
                        to={`/wiki/${page.slug}`}
                        onClick={onClose}
                        className="block"
                      >
                        <Card className="border-2 hover:border-secondary transition-colors">
                          <CardContent className="p-3 space-y-1">
                            <h4 className="font-bold text-sm line-clamp-1 hover:text-secondary transition-colors">
                              {page.title}
                            </h4>
                            <p className="text-xs text-muted-foreground line-clamp-2">
                              {page.content.substring(0, 100).replace(/[#*_\[\]]/g, '')}...
                            </p>
                            <div className="flex gap-2 text-xs text-muted-foreground">
                              <Badge variant="secondary" className="text-xs px-1 py-0">위키</Badge>
                              <span>{page.editor}</span>
                            </div>
                          </CardContent>
                        </Card>
                      </Link>
                    </motion.div>
                  ))}
                  {results.wikis.length > 3 && (
                    <Button variant="ghost" size="sm" onClick={handleViewAll} className="w-full">
                      위키 결과 {results.wikis.length - 3}개 더보기
                    </Button>
                  )}
                </motion.div>
              )}
            </>
          )}

          {/* Quick Links */}
          {!searched && (
            <div className="space-y-4">
              <div>
                <h3 className="font-bold text-sm text-muted-foreground mb-2">빠른 검색</h3>
                <div className="grid grid-cols-2 gap-2">
                  {['tutorial', '마크다운', '시작하기', '위키', 'React', 'JavaScript'].map(tag => (
                    <Button
                      key={tag}
                      variant="outline"
                      size="sm"
                      onClick={() => {
                        setQuery(tag)
                        const e = { preventDefault: () => {} }
                        handleSearch(e)
                      }}
                      className="justify-start"
                    >
                      {tag}
                    </Button>
                  ))}
                </div>
              </div>
              
              <div className="text-xs text-muted-foreground bg-muted p-3 rounded">
                <p className="font-bold mb-1">💡 검색 팁</p>
                <ul className="list-disc list-inside space-y-0.5">
                  <li>여러 키워드로 검색 가능</li>
                  <li>블로그와 위키를 동시 검색</li>
                  <li>ESC 키로 닫기</li>
                </ul>
              </div>
            </div>
          )}
        </div>
          </motion.div>
        </>
      )}
    </AnimatePresence>
  )
}

export default SearchSidebar


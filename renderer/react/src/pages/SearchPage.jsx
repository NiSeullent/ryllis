import { useState } from 'react'
import { Link } from 'react-router-dom'
import { blogAPI, wikiAPI, formatDate } from '../utils/api'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent } from '@/components/ui/card'
import { Badge } from '@/components/ui/badge'
import RightSidebar from '@/components/RightSidebar'

function SearchPage() {
  const [query, setQuery] = useState('')
  const [results, setResults] = useState({ blogs: [], wikis: [] })
  const [loading, setLoading] = useState(false)
  const [searched, setSearched] = useState(false)
  const [error, setError] = useState(null)
  const [filter, setFilter] = useState('all')

  const handleSearch = async (e) => {
    e.preventDefault()
    
    if (!query.trim()) {
      return
    }

    setLoading(true)
    setSearched(true)
    setError(null)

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
      setError(err.message)
      setResults({ blogs: [], wikis: [] })
    } finally {
      setLoading(false)
    }
  }

  const highlightText = (text, searchQuery) => {
    if (!searchQuery) return text
    
    const regex = new RegExp(`(${searchQuery})`, 'gi')
    const parts = text.split(regex)
    return parts.map((part, i) => 
      regex.test(part) 
        ? <mark key={i} className="bg-yellow-200 px-1 rounded">{part}</mark> 
        : part
    )
  }

  const filteredResults = {
    blogs: filter === 'wiki' ? [] : results.blogs,
    wikis: filter === 'blog' ? [] : results.wikis
  }

  const totalResults = filteredResults.blogs.length + filteredResults.wikis.length

  return (
    <div className="flex">
      {/* Main Content */}
      <div className="flex-1 p-6 space-y-8">
      {/* Header */}
      <div className="text-center space-y-2">
        <h1 className="text-5xl font-bold text-foreground flex items-center justify-center gap-2">
          <span>🔍</span> 검색
        </h1>
        <p className="text-lg text-muted-foreground">블로그와 위키에서 검색합니다</p>
      </div>

      {/* Search Form */}
      <form onSubmit={handleSearch} className="max-w-3xl mx-auto">
        <div className="flex gap-3">
          <Input
            type="text"
            className="text-lg h-12"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="검색어를 입력하세요..."
            autoFocus
          />
          <Button type="submit" size="lg" className="px-8" disabled={loading}>
            {loading ? '검색 중...' : '검색'}
          </Button>
        </div>
      </form>

      {searched && (
        <>
          {/* Filter Buttons */}
          <div className="flex gap-2 justify-center flex-wrap">
            <Button
              variant={filter === 'all' ? 'default' : 'outline'}
              onClick={() => setFilter('all')}
            >
              전체 ({results.blogs.length + results.wikis.length})
            </Button>
            <Button
              variant={filter === 'blog' ? 'default' : 'outline'}
              onClick={() => setFilter('blog')}
            >
              블로그 ({results.blogs.length})
            </Button>
            <Button
              variant={filter === 'wiki' ? 'default' : 'outline'}
              onClick={() => setFilter('wiki')}
            >
              위키 ({results.wikis.length})
            </Button>
          </div>

          {/* Results */}
          <div className="max-w-4xl mx-auto space-y-6">
            {error && (
              <Card className="border-destructive">
                <CardContent className="pt-6">
                  <p className="text-destructive">검색 중 오류가 발생했습니다: {error}</p>
                </CardContent>
              </Card>
            )}

            {loading ? (
              <div className="flex items-center justify-center py-12">
                <div className="text-lg text-muted-foreground">검색 중...</div>
              </div>
            ) : totalResults === 0 ? (
              <Card>
                <CardContent className="py-12 text-center space-y-4">
                  <h3 className="text-xl font-bold">검색 결과가 없습니다</h3>
                  <p className="text-muted-foreground">"{query}"에 대한 결과를 찾을 수 없습니다.</p>
                  <div className="inline-block text-left bg-muted p-4 rounded-lg">
                    <ul className="list-disc list-inside space-y-1 text-sm text-muted-foreground">
                      <li>다른 키워드로 검색해보세요</li>
                      <li>철자가 정확한지 확인하세요</li>
                      <li>더 일반적인 단어를 사용해보세요</li>
                    </ul>
                  </div>
                </CardContent>
              </Card>
            ) : (
              <>
                {/* Results Summary */}
                <Card>
                  <CardContent className="py-4 text-center">
                    <span className="font-bold text-lg">{totalResults}개</span>
                    <span className="text-muted-foreground">의 결과를 찾았습니다</span>
                  </CardContent>
                </Card>

                {/* Blog Results */}
                {filteredResults.blogs.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                      <span>📝</span> 블로그
                    </h2>
                    <div className="space-y-3">
                      {filteredResults.blogs.map(post => (
                        <Card key={post.id} className="border-2 hover:border-primary transition-colors">
                          <Link to={`/blog/${post.id}`}>
                            <CardContent className="p-6 space-y-3">
                              <h3 className="text-xl font-bold text-foreground hover:text-primary transition-colors">
                                {highlightText(post.title, query)}
                              </h3>
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {highlightText(post.content.substring(0, 200).replace(/[#*_\[\]]/g, ''), query)}
                              </p>
                              <div className="flex flex-wrap gap-2 items-center text-sm">
                                <Badge>블로그</Badge>
                                <span className="text-muted-foreground">작성자: {post.author}</span>
                                <span className="text-muted-foreground">·</span>
                                <span className="text-muted-foreground">{formatDate(post.created_at)}</span>
                              </div>
                            </CardContent>
                          </Link>
                        </Card>
                      ))}
                    </div>
                  </section>
                )}

                {/* Wiki Results */}
                {filteredResults.wikis.length > 0 && (
                  <section className="space-y-4">
                    <h2 className="text-2xl font-bold text-foreground flex items-center gap-2">
                      <span>📚</span> 위키
                    </h2>
                    <div className="space-y-3">
                      {filteredResults.wikis.map(page => (
                        <Card key={page.id} className="border-2 hover:border-secondary transition-colors">
                          <Link to={`/wiki/${page.slug}`}>
                            <CardContent className="p-6 space-y-3">
                              <h3 className="text-xl font-bold text-foreground hover:text-secondary transition-colors">
                                {highlightText(page.title, query)}
                              </h3>
                              <p className="text-sm text-muted-foreground line-clamp-2">
                                {highlightText(page.content.substring(0, 200).replace(/[#*_\[\]]/g, ''), query)}
                              </p>
                              <div className="flex flex-wrap gap-2 items-center text-sm text-muted-foreground">
                                <Badge variant="secondary">위키</Badge>
                                <span>편집자: {page.editor}</span>
                                <span>·</span>
                                <span>{formatDate(page.updated_at)}</span>
                              </div>
                            </CardContent>
                          </Link>
                        </Card>
                      ))}
                    </div>
                  </section>
                )}
              </>
            )}
          </div>
        </>
      )}

      {/* Suggestions */}
      {!searched && (
        <div className="text-center space-y-4">
          <h3 className="text-xl font-bold text-foreground">인기 검색어</h3>
          <div className="flex gap-2 justify-center flex-wrap">
            {['tutorial', '마크다운', '시작하기', '위키'].map(tag => (
              <Button
                key={tag}
                variant="outline"
                onClick={() => setQuery(tag)}
              >
                {tag}
              </Button>
            ))}
          </div>
        </div>
      )}
      </div>

      {/* Right Sidebar */}
      <RightSidebar recentPosts={results.blogs} recentWiki={results.wikis} />
    </div>
  )
}

export default SearchPage

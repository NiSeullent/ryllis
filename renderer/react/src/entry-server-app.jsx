import React, { createContext, useContext, useState, useEffect } from 'react'
import { Routes, Route, Link } from 'react-router-dom'
import { motion, AnimatePresence } from 'framer-motion'
import HomePage from './pages/HomePage'
import BlogList from './pages/BlogList'
import BlogDetail from './pages/BlogDetail'
import BlogEditor from './pages/BlogEditor'
import WikiList from './pages/WikiList'
import WikiDetail from './pages/WikiDetail'
import WikiEditor from './pages/WikiEditor'
import SearchPage from './pages/SearchPage'
import LoginPage from './pages/auth/LoginPage'
import RegisterPage from './pages/auth/RegisterPage'
import ProfilePage from './pages/user/ProfilePage'
import UserManagementPage from './pages/admin/UserManagementPage'
import PermissionManagementPage from './pages/admin/PermissionManagementPage'
import SearchSidebar from './components/SearchSidebar'
import { Button } from './components/ui/button'
import { Badge } from './components/ui/badge'

// SSR용 더미 AuthContext
const AuthContext = createContext(null)

function SSRAuthProvider({ children }) {
  // SSR에서는 인증 상태를 제공하지 않음
  const authValue = {
    user: null,
    isAuthenticated: false,
    isAdmin: () => false,
    login: () => Promise.resolve(),
    logout: () => {},
    register: () => Promise.resolve(),
  }

  return <AuthContext.Provider value={authValue}>{children}</AuthContext.Provider>
}

function useAuth() {
  const context = useContext(AuthContext)
  if (!context) {
    throw new Error('useAuth must be used within AuthProvider')
  }
  return context
}

function AppContent({ pageProps = {} }) {
  const [sidebarOpen, setSidebarOpen] = useState(false)
  const [searchOpen, setSearchOpen] = useState(false)
  const [isClient, setIsClient] = useState(false)
  const [isMobile, setIsMobile] = useState(false)
  const { user, logout, isAuthenticated, isAdmin } = useAuth()

  useEffect(() => {
    setIsClient(true)
  }, [])

  // 모바일 감지
  useEffect(() => {
    const checkMobile = () => {
      setIsMobile(window.innerWidth < 1024) // lg breakpoint
    }
    checkMobile()
    window.addEventListener('resize', checkMobile)
    return () => window.removeEventListener('resize', checkMobile)
  }, [])

  // ESC 키로 모바일 사이드바 닫기
  useEffect(() => {
    const handleEsc = (e) => {
      if (e.key === 'Escape' && sidebarOpen && isMobile) {
        setSidebarOpen(false)
      }
    }
    window.addEventListener('keydown', handleEsc)
    return () => window.removeEventListener('keydown', handleEsc)
  }, [sidebarOpen, isMobile])

  return (
      <div className="min-h-screen flex flex-col bg-background">
        {/* Header */}
        <header className="sticky top-0 z-50 bg-primary text-white border-b-2 border-primary-foreground/20">
          <div className="px-4 h-14 flex items-center justify-between">
            <div className="flex items-center gap-4">
              <button 
                className="lg:hidden p-2 hover:bg-white/10 rounded transition-colors"
                onClick={() => setSidebarOpen(!sidebarOpen)}
                aria-label="Toggle sidebar"
              >
                <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 6h16M4 12h16M4 18h16" />
                </svg>
              </button>
              
              <Link to="/" className="flex items-center gap-2 font-bold text-lg hover:opacity-80 transition-opacity">
                <span className="text-2xl">🌸</span>
                <span>Nyase Note</span>
              </Link>
            </div>
            
            <div className="hidden md:flex items-center gap-2">
              <nav className="flex gap-1">
                <Link to="/" className="px-3 py-1.5 text-sm rounded hover:bg-white/10 transition-colors">홈</Link>
                <Link to="/blog" className="px-3 py-1.5 text-sm rounded hover:bg-white/10 transition-colors">블로그</Link>
                <Link to="/wiki" className="px-3 py-1.5 text-sm rounded hover:bg-white/10 transition-colors">위키</Link>
                <button
                  onClick={() => setSearchOpen(true)}
                  className="px-3 py-1.5 text-sm rounded hover:bg-white/10 transition-colors flex items-center gap-1"
                >
                  <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                  </svg>
                  검색
                </button>
              </nav>
              
              {/* 클라이언트에서만 로그인 상태 표시 (SSR mismatch 방지) */}
              {!isClient ? (
                // SSR 플레이스홀더
                <div className="flex gap-2 ml-4 pl-4 border-l-2 border-white/20 invisible">
                  <Button size="sm" variant="outline" className="bg-white/10 border-white/30">
                    로그인
                  </Button>
                </div>
              ) : isAuthenticated ? (
                <div className="flex items-center gap-2 ml-4 pl-4 border-l-2 border-white/20">
                  <Link 
                    to={`/user/${user?.username || 'guest'}`}
                    className="flex items-center gap-2 px-3 py-1.5 text-sm rounded hover:bg-white/10 transition-colors"
                  >
                    <span>{user?.nickname || user?.username || 'Guest'}</span>
                    {user?.role === 'admin' && <Badge className="bg-white/20 text-white text-xs">관리자</Badge>}
                  </Link>
                  {isAdmin() && (
                    <Link 
                      to="/admin/users"
                      className="px-3 py-1.5 text-sm rounded hover:bg-white/10 transition-colors"
                    >
                      ⚙️ 관리
                    </Link>
                  )}
                  <button
                    onClick={() => logout()}
                    className="px-3 py-1.5 text-sm rounded hover:bg-white/10 transition-colors"
                  >
                    로그아웃
                  </button>
                </div>
              ) : (
                <div className="flex gap-2 ml-4 pl-4 border-l-2 border-white/20">
                  <Link to="/login">
                    <Button size="sm" variant="outline" className="bg-white/10 border-white/30 hover:bg-white/20 text-white">
                      로그인
                    </Button>
                  </Link>
                  <Link to="/register">
                    <Button size="sm" variant="secondary">
                      회원가입
                    </Button>
                  </Link>
                </div>
              )}
            </div>
          </div>
        </header>

        {/* Main Layout - 3 Column */}
        <div className="flex-1 flex relative">
          {/* Left Sidebar - Desktop */}
          <aside className="hidden lg:block w-64 border-r-2 border-border bg-card p-4 overflow-y-auto">
            <nav className="space-y-1">
              <div className="mb-4">
                <h3 className="font-bold text-sm text-muted-foreground mb-2 px-2">메뉴</h3>
                <Link to="/" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                  🏠 대문
                </Link>
                <Link to="/blog" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                  📝 블로그
                </Link>
                <Link to="/wiki" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                  📚 위키
                </Link>
                <Link to="/search" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                  🔍 검색
                </Link>
              </div>

              {/* 클라이언트에서만 인증 관련 메뉴 표시 */}
              {isClient && isAuthenticated && (
                <div className="border-t-2 border-border pt-4">
                  <h3 className="font-bold text-sm text-muted-foreground mb-2 px-2">내 활동</h3>
                  <Link to={`/user/${user?.username || 'guest'}`} className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                    👤 내 프로필
                  </Link>
                  <Link to="/blog/new" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                    ✏️ 글쓰기
                  </Link>
                  <Link to="/wiki/new" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                    📄 새 문서
                  </Link>
                </div>
              )}

              {isClient && isAdmin() && (
                <div className="border-t-2 border-border pt-4">
                  <h3 className="font-bold text-sm text-muted-foreground mb-2 px-2">관리</h3>
                  <Link to="/admin/users" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                    👥 회원 관리
                  </Link>
                  <Link to="/admin/permissions" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                    🔐 권한 관리
                  </Link>
                </div>
              )}

              <div className="border-t-2 border-border pt-4">
                <h3 className="font-bold text-sm text-muted-foreground mb-2 px-2">도구</h3>
                {(!isClient || !isAuthenticated) && (
                  <>
                    <Link to="/login" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                      🔐 로그인
                    </Link>
                    <Link to="/register" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                      ✨ 회원가입
                    </Link>
                  </>
                )}
                <a href="#" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                  ℹ️ 도움말
                </a>
              </div>
            </nav>
          </aside>

          {/* Left Sidebar - Mobile Overlay */}
          <AnimatePresence>
            {sidebarOpen && isMobile && (
              <>
                {/* Overlay */}
                <motion.div
                  initial={{ opacity: 0 }}
                  animate={{ opacity: 1 }}
                  exit={{ opacity: 0 }}
                  transition={{ duration: 0.2 }}
                  className="fixed inset-0 bg-black/50 z-40"
                  onClick={() => setSidebarOpen(false)}
                />
                
                {/* Sidebar */}
                <motion.aside
                  initial={{ x: '-100%' }}
                  animate={{ x: 0 }}
                  exit={{ x: '-100%' }}
                  transition={{ type: 'spring', damping: 30, stiffness: 300 }}
                  className="fixed top-0 left-0 h-full w-64 bg-card border-r-2 border-border p-4 overflow-y-auto z-50 shadow-2xl"
                >
                  {/* 닫기 버튼 */}
                  <div className="flex justify-between items-center mb-4">
                    <h2 className="font-bold text-lg">메뉴</h2>
                    <button
                      onClick={() => setSidebarOpen(false)}
                      className="p-2 hover:bg-accent rounded transition-colors"
                      aria-label="닫기"
                    >
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                    </button>
                  </div>

                  <nav className="space-y-1">
                    <div className="mb-4">
                      <h3 className="font-bold text-sm text-muted-foreground mb-2 px-2">메뉴</h3>
                      <Link to="/" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                        🏠 대문
                      </Link>
                      <Link to="/blog" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                        📝 블로그
                      </Link>
                      <Link to="/wiki" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                        📚 위키
                      </Link>
                      <Link to="/search" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                        🔍 검색
                      </Link>
                    </div>

                    {isClient && isAuthenticated && (
                      <div className="border-t-2 border-border pt-4">
                        <h3 className="font-bold text-sm text-muted-foreground mb-2 px-2">내 활동</h3>
                        <Link to={`/user/${user?.username}`} className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                          👤 내 프로필
                        </Link>
                        <Link to="/blog/new" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                          ✏️ 글쓰기
                        </Link>
                        <Link to="/wiki/new" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                          📄 새 문서
                        </Link>
                      </div>
                    )}

                    {isClient && isAdmin && isAdmin() && (
                      <div className="border-t-2 border-border pt-4">
                        <h3 className="font-bold text-sm text-muted-foreground mb-2 px-2">관리</h3>
                        <Link to="/admin/users" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                          👥 회원 관리
                        </Link>
                        <Link to="/admin/permissions" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                          🔐 권한 관리
                        </Link>
                      </div>
                    )}

                    <div className="border-t-2 border-border pt-4">
                      <h3 className="font-bold text-sm text-muted-foreground mb-2 px-2">도구</h3>
                      {isClient && !isAuthenticated && (
                        <>
                          <Link to="/login" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                            🔐 로그인
                          </Link>
                          <Link to="/register" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors" onClick={() => setSidebarOpen(false)}>
                            ✨ 회원가입
                          </Link>
                        </>
                      )}
                      <a href="#" className="block px-3 py-2 text-sm rounded hover:bg-accent transition-colors">
                        ℹ️ 도움말
                      </a>
                    </div>
                  </nav>
                </motion.aside>
              </>
            )}
          </AnimatePresence>

          {/* Main Content */}
          <main className="flex-1 min-w-0">
            <Routes>
              <Route path="/" element={<HomePage 
                initialPage={pageProps.initialPage}
                error={pageProps.error}
              />} />
              <Route path="/blog" element={<BlogList 
                initialPosts={pageProps.initialPosts || []}
              />} />
              <Route path="/blog/:id" element={<BlogDetail 
                initialPost={pageProps.initialPost}
              />} />
              <Route path="/blog/new" element={<BlogEditor />} />
              <Route path="/blog/:id/edit" element={<BlogEditor />} />
              <Route path="/wiki" element={<WikiList 
                initialPages={pageProps.initialPages || []}
              />} />
              <Route path="/wiki/:slug" element={<WikiDetail 
                initialPage={pageProps.initialPage}
              />} />
              <Route path="/wiki/new" element={<WikiEditor />} />
              <Route path="/wiki/:slug/edit" element={<WikiEditor />} />
              <Route path="/search" element={<SearchPage />} />
              
              {/* Auth Routes */}
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              
              {/* User Routes */}
              <Route path="/user/:username" element={<ProfilePage />} />
              
              {/* Admin Routes */}
              <Route path="/admin/users" element={<UserManagementPage />} />
              <Route path="/admin/permissions" element={<PermissionManagementPage />} />
            </Routes>
          </main>
        </div>

        {/* Footer */}
        <footer className="border-t-2 border-border bg-card py-6 mt-8">
          <div className="px-4 text-center text-sm">
            <p className="text-muted-foreground mb-1">© 2025 Ryllis Community - Powered by Anemone Framework</p>
            <p className="text-xs text-muted-foreground space-x-2">
              <a href="https://github.com" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">GitHub</a>
              <span>·</span>
              <a href="/wiki/main-page" className="text-primary hover:underline">위키 메인</a>
              <span>·</span>
              <a href="/wiki/getting-started" className="text-primary hover:underline">시작하기</a>
            </p>
          </div>
        </footer>

        {/* Search Sidebar */}
        <SearchSidebar isOpen={searchOpen} onClose={() => setSearchOpen(false)} />
      </div>
  )
}

function SSRApp({ pageProps = {} }) {
  return (
    <SSRAuthProvider>
      <AppContent pageProps={pageProps} />
    </SSRAuthProvider>
  )
}

export default SSRApp


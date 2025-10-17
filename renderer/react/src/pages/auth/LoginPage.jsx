import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

function LoginPage() {
  const navigate = useNavigate()
  const [isClient, setIsClient] = useState(false)
  
  const [formData, setFormData] = useState({
    username: '',
    password: '',
    rememberMe: false
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    setIsClient(true)
  }, [])

  const handleChange = (e) => {
    const { name, value, type, checked } = e.target
    setFormData(prev => ({
      ...prev,
      [name]: type === 'checkbox' ? checked : value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!isClient) return // SSR에서는 실행 안됨
    
    setLoading(true)
    setError(null)

    try {
      // API 호출
      const response = await fetch('/api/auth/login', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ 
          username: formData.username, 
          password: formData.password 
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || '로그인 실패')
      }

      const data = await response.json()
      
      // 로그인 상태 저장
      const storage = formData.rememberMe ? localStorage : sessionStorage
      storage.setItem('user', JSON.stringify(data.user))
      storage.setItem('token', data.token)
      
      if (formData.rememberMe) {
        localStorage.setItem('rememberMe', 'true')
      }

      // 페이지 새로고침하여 AuthContext 업데이트
      window.location.href = '/'
    } catch (err) {
      console.error('로그인 오류:', err)
      setError(err.message || '로그인에 실패했습니다.')
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center min-h-[80vh] p-6">
      <Card className="w-full max-w-md border-2">
        <CardHeader className="border-b-2 bg-muted/30 text-center">
          <CardTitle className="text-2xl">🔐 로그인</CardTitle>
        </CardHeader>
        <CardContent className="pt-6">
          <form onSubmit={handleSubmit} className="space-y-4">
            {error && (
              <div className="p-3 border-2 border-destructive bg-destructive/10 rounded text-sm text-destructive">
                {error}
              </div>
            )}

            <div>
              <label htmlFor="username" className="block text-sm font-medium mb-2">
                아이디
              </label>
              <Input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                required
                placeholder="아이디를 입력하세요"
                autoComplete="username"
                disabled={!isClient}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-2">
                비밀번호
              </label>
              <Input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                placeholder="비밀번호를 입력하세요"
                autoComplete="current-password"
                disabled={!isClient}
              />
            </div>

            <div className="flex items-center justify-between text-sm">
              <label className="flex items-center gap-2 cursor-pointer">
                <input 
                  type="checkbox" 
                  name="rememberMe"
                  className="w-4 h-4"
                  checked={formData.rememberMe}
                  onChange={handleChange}
                  disabled={!isClient}
                />
                <span>로그인 상태 유지</span>
              </label>
              <Link to="/forgot-password" className="text-primary hover:underline">
                비밀번호 찾기
              </Link>
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={loading || !isClient}>
              {loading ? '로그인 중...' : '로그인'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm border-t-2 pt-6">
            <span className="text-muted-foreground">계정이 없으신가요? </span>
            <Link to="/register" className="text-primary font-medium hover:underline">
              회원가입
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default LoginPage

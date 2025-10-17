import { useState, useEffect } from 'react'
import { Link, useNavigate } from 'react-router-dom'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card'

function RegisterPage() {
  const navigate = useNavigate()
  const [isClient, setIsClient] = useState(false)
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    password: '',
    passwordConfirm: '',
    nickname: ''
  })
  const [loading, setLoading] = useState(false)
  const [error, setError] = useState(null)

  useEffect(() => {
    setIsClient(true)
  }, [])

  const handleChange = (e) => {
    setFormData(prev => ({
      ...prev,
      [e.target.name]: e.target.value
    }))
  }

  const handleSubmit = async (e) => {
    e.preventDefault()
    if (!isClient) return
    
    setError(null)

    // 비밀번호 확인
    if (formData.password !== formData.passwordConfirm) {
      setError('비밀번호가 일치하지 않습니다.')
      return
    }

    // 비밀번호 길이 검사
    if (formData.password.length < 8) {
      setError('비밀번호는 8자 이상이어야 합니다.')
      return
    }

    setLoading(true)

    try {
      const response = await fetch('/api/auth/register', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          username: formData.username,
          email: formData.email,
          password: formData.password,
          nickname: formData.nickname
        })
      })

      if (!response.ok) {
        const errorData = await response.json()
        throw new Error(errorData.error || '회원가입 실패')
      }

      alert('회원가입이 완료되었습니다. 로그인해주세요.')
      navigate('/login')
    } catch (err) {
      setError(err.message)
    } finally {
      setLoading(false)
    }
  }

  return (
    <div className="flex items-center justify-center min-h-[80vh] p-6">
      <Card className="w-full max-w-md border-2">
        <CardHeader className="border-b-2 bg-muted/30 text-center">
          <CardTitle className="text-2xl">✨ 회원가입</CardTitle>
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
                아이디 *
              </label>
              <Input
                type="text"
                id="username"
                name="username"
                value={formData.username}
                onChange={handleChange}
                required
                placeholder="영문, 숫자 4-20자"
                pattern="[a-zA-Z0-9]{4,20}"
                autoComplete="username"
                disabled={!isClient}
              />
              <p className="text-xs text-muted-foreground mt-1">
                영문, 숫자만 사용 가능 (4-20자)
              </p>
            </div>

            <div>
              <label htmlFor="nickname" className="block text-sm font-medium mb-2">
                닉네임 *
              </label>
              <Input
                type="text"
                id="nickname"
                name="nickname"
                value={formData.nickname}
                onChange={handleChange}
                required
                placeholder="닉네임"
                maxLength={20}
                disabled={!isClient}
              />
            </div>

            <div>
              <label htmlFor="email" className="block text-sm font-medium mb-2">
                이메일 *
              </label>
              <Input
                type="email"
                id="email"
                name="email"
                value={formData.email}
                onChange={handleChange}
                required
                placeholder="email@example.com"
                autoComplete="email"
                disabled={!isClient}
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium mb-2">
                비밀번호 *
              </label>
              <Input
                type="password"
                id="password"
                name="password"
                value={formData.password}
                onChange={handleChange}
                required
                placeholder="8자 이상"
                minLength={8}
                autoComplete="new-password"
                disabled={!isClient}
              />
            </div>

            <div>
              <label htmlFor="passwordConfirm" className="block text-sm font-medium mb-2">
                비밀번호 확인 *
              </label>
              <Input
                type="password"
                id="passwordConfirm"
                name="passwordConfirm"
                value={formData.passwordConfirm}
                onChange={handleChange}
                required
                placeholder="비밀번호 재입력"
                autoComplete="new-password"
                disabled={!isClient}
              />
            </div>

            <div className="pt-2">
              <label className="flex items-start gap-2 cursor-pointer">
                <input type="checkbox" required className="w-4 h-4 mt-1" disabled={!isClient} />
                <span className="text-sm">
                  <Link to="/terms" className="text-primary hover:underline">이용약관</Link> 및{' '}
                  <Link to="/privacy" className="text-primary hover:underline">개인정보처리방침</Link>에 동의합니다.
                </span>
              </label>
            </div>

            <Button type="submit" className="w-full" size="lg" disabled={loading || !isClient}>
              {loading ? '가입 중...' : '회원가입'}
            </Button>
          </form>

          <div className="mt-6 text-center text-sm border-t-2 pt-6">
            <span className="text-muted-foreground">이미 계정이 있으신가요? </span>
            <Link to="/login" className="text-primary font-medium hover:underline">
              로그인
            </Link>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}

export default RegisterPage

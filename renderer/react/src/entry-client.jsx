import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import { AuthProvider } from './contexts/AuthContext'
import App from './App'
import './index.css'

/**
 * 클라이언트 사이드 hydration
 * SSR로 렌더링된 HTML을 React로 hydrate합니다
 */
const root = document.getElementById('root')

// SSR된 HTML이 있으면 hydrate, 없으면 render
if (root.hasChildNodes()) {
  ReactDOM.hydrateRoot(
    root,
    <React.StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </React.StrictMode>
  )
} else {
  ReactDOM.createRoot(root).render(
    <React.StrictMode>
      <BrowserRouter>
        <AuthProvider>
          <App />
        </AuthProvider>
      </BrowserRouter>
    </React.StrictMode>
  )
}

// 초기 상태 복원 (필요한 경우)
if (window.__INITIAL_STATE__) {
  // AuthContext 등에서 초기 상태 사용 가능
  console.log('Initial state loaded:', window.__INITIAL_STATE__)
}


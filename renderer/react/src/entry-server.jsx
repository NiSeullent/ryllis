import React from 'react'
import { renderToString } from 'react-dom/server'
import { StaticRouter } from 'react-router-dom/server'
import SSRApp from './entry-server-app'

// React를 전역으로 노출 (JSX transform에 필요)
globalThis.React = React

/**
 * SSR 렌더링 함수
 * @param {string} url - 렌더링할 URL
 * @param {object} context - 라우팅 컨텍스트
 * @returns {string} 렌더링된 HTML 문자열
 */
function render(url, context) {
  context = context || {}
  
  // 서버에서 주입한 데이터 가져오기
  const serverData = globalThis.__SERVER_DATA__ || {}
  
  // URL에 따라 pageProps 구성
  let pageProps = {}
  
  if (url === '/' || url === '') {
    // 홈페이지
    pageProps = {
      initialPosts: serverData.recentPosts || [],
      initialWiki: serverData.recentWiki || []
    }
  } else if (url === '/blog') {
    // 블로그 목록
    pageProps = {
      initialPosts: serverData.posts || []
    }
  } else if (url === '/wiki') {
    // 위키 목록
    pageProps = {
      initialPages: serverData.pages || []
    }
  } else if (url.startsWith('/blog/')) {
    // 블로그 상세
    pageProps = {
      initialPost: serverData.post || null
    }
  } else if (url.startsWith('/wiki/')) {
    // 위키 상세
    pageProps = {
      initialPage: serverData.page || null
    }
  }
  
  const html = renderToString(
    React.createElement(
      StaticRouter,
      { location: url, context: context },
      React.createElement(SSRApp, { pageProps })
    )
  )
  
  return html
}

// 전역에 renderApp 함수 노출
globalThis.renderApp = render

// export는 esbuild가 처리
export { render }


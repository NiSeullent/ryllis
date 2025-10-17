package main

import (
	"encoding/json"
	"fmt"
	"log"
	"os"
	"sync"

	"github.com/buke/quickjs-go"
)

// SSREngine은 quickjs-go를 사용하는 SSR 렌더링 엔진입니다
type SSREngine struct {
	rt          *quickjs.Runtime
	ctx         *quickjs.Context
	ssrBundle   string
	mu          sync.RWMutex
	initialized bool
}

// NewSSREngine은 새로운 SSR 엔진을 생성합니다
func NewSSREngine() (*SSREngine, error) {
	engine := &SSREngine{}

	// SSR 번들 로드
	if err := engine.loadSSRBundle(); err != nil {
		return nil, fmt.Errorf("failed to load SSR bundle: %w", err)
	}

	// Runtime 생성
	engine.rt = quickjs.NewRuntime()

	// Context 생성
	engine.ctx = engine.rt.NewContext()

	// 글로벌 객체 설정
	if err := engine.setupGlobals(); err != nil {
		return nil, fmt.Errorf("failed to setup globals: %w", err)
	}

	// SSR 스크립트 실행
	if err := engine.executeBundle(); err != nil {
		return nil, fmt.Errorf("failed to execute bundle: %w", err)
	}

	engine.initialized = true
	return engine, nil
}

// loadSSRBundle은 SSR 번들 파일을 로드합니다
func (e *SSREngine) loadSSRBundle() error {
	bundlePath := os.Getenv("ANEMONE_SSR_BUNDLE")
	if bundlePath == "" {
		bundlePath = "./renderer/react/dist-ssr/ssr-bundle.js"
	}

	data, err := os.ReadFile(bundlePath)
	if err != nil {
		return fmt.Errorf("failed to read SSR bundle at %s: %w", bundlePath, err)
	}

	e.ssrBundle = string(data)
	return nil
}

// setupGlobals은 SSR 환경에 필요한 전역 객체를 설정합니다
func (e *SSREngine) setupGlobals() error {
	globals := e.ctx.Globals()

	// console 객체
	console := e.ctx.Object()
	console.Set("log", e.ctx.Function(func(ctx *quickjs.Context, this *quickjs.Value, args []*quickjs.Value) *quickjs.Value {
		for _, arg := range args {
			fmt.Printf("[SSR Console] %s\n", arg.String())
		}
		return ctx.Null()
	}))
	console.Set("error", e.ctx.Function(func(ctx *quickjs.Context, this *quickjs.Value, args []*quickjs.Value) *quickjs.Value {
		for _, arg := range args {
			fmt.Printf("[SSR Error] %s\n", arg.String())
		}
		return ctx.Null()
	}))
	console.Set("warn", e.ctx.Function(func(ctx *quickjs.Context, this *quickjs.Value, args []*quickjs.Value) *quickjs.Value {
		for _, arg := range args {
			fmt.Printf("[SSR Warn] %s\n", arg.String())
		}
		return ctx.Null()
	}))
	globals.Set("console", console)

	// global 및 globalThis 참조
	globals.Set("global", globals)
	globals.Set("globalThis", globals)

	// process 객체
	process := e.ctx.Object()
	env := e.ctx.Object()
	env.Set("NODE_ENV", e.ctx.String("production"))
	process.Set("env", env)
	globals.Set("process", process)

	// 타이머 및 polyfills
	result := e.ctx.Eval(`
		if (typeof setTimeout === 'undefined') {
			globalThis.setTimeout = function(fn, delay) { 
				return 0; 
			};
		}
		if (typeof setInterval === 'undefined') {
			globalThis.setInterval = function(fn, delay) { 
				return 0; 
			};
		}
		if (typeof clearTimeout === 'undefined') {
			globalThis.clearTimeout = function(id) {};
		}
		if (typeof clearInterval === 'undefined') {
			globalThis.clearInterval = function(id) {};
		}
		
		// MessageChannel polyfill (React 18 concurrent features용)
		if (typeof MessageChannel === 'undefined') {
			globalThis.MessageChannel = class MessageChannel {
				constructor() {
					this.port1 = { onmessage: null, postMessage: function() {} };
					this.port2 = { onmessage: null, postMessage: function() {} };
				}
			};
		}
		
		// URL polyfill (React Router 등에서 사용)
		if (typeof URL === 'undefined') {
			globalThis.URL = class URL {
				constructor(url, base) {
					// 간단한 URL 파싱
					this.href = url;
					this.protocol = 'http:';
					this.host = 'localhost';
					this.hostname = 'localhost';
					this.port = '';
					this.pathname = url.startsWith('/') ? url : '/' + url;
					this.search = '';
					this.hash = '';
					this.origin = 'http://localhost';
					
					// '?'와 '#' 파싱
					const questionIdx = url.indexOf('?');
					const hashIdx = url.indexOf('#');
					
					if (questionIdx !== -1) {
						this.pathname = url.substring(0, questionIdx);
						if (hashIdx !== -1) {
							this.search = url.substring(questionIdx, hashIdx);
							this.hash = url.substring(hashIdx);
						} else {
							this.search = url.substring(questionIdx);
						}
					} else if (hashIdx !== -1) {
						this.pathname = url.substring(0, hashIdx);
						this.hash = url.substring(hashIdx);
					}
				}
				
				toString() {
					return this.href;
				}
			};
			
			globalThis.URLSearchParams = class URLSearchParams {
				constructor(search) {
					this.params = new Map();
					if (search && search.startsWith('?')) {
						search = search.substring(1);
					}
					if (search) {
						search.split('&').forEach(pair => {
							const [key, value] = pair.split('=');
							if (key) {
								this.params.set(decodeURIComponent(key), decodeURIComponent(value || ''));
							}
						});
					}
				}
				
				get(key) {
					return this.params.get(key);
				}
				
				set(key, value) {
					this.params.set(key, value);
				}
				
				has(key) {
					return this.params.has(key);
				}
				
				toString() {
					const pairs = [];
					this.params.forEach((value, key) => {
						pairs.push(encodeURIComponent(key) + '=' + encodeURIComponent(value));
					});
					return pairs.join('&');
				}
			};
		}
		
		// queueMicrotask polyfill
		if (typeof queueMicrotask === 'undefined') {
			globalThis.queueMicrotask = function(callback) {
				if (typeof Promise !== 'undefined') {
					Promise.resolve().then(callback).catch(function(err) {
						setTimeout(function() { throw err; }, 0);
					});
				} else {
					setTimeout(callback, 0);
				}
			};
		}
		
		// TextEncoder/TextDecoder polyfill
		if (typeof TextEncoder === 'undefined') {
			globalThis.TextEncoder = class TextEncoder {
				constructor() {
					this.encoding = 'utf-8';
				}
				encode(str) {
					const buf = [];
					for (let i = 0; i < str.length; i++) {
						let charCode = str.charCodeAt(i);
						if (charCode < 0x80) {
							buf.push(charCode);
						} else if (charCode < 0x800) {
							buf.push(0xc0 | (charCode >> 6), 0x80 | (charCode & 0x3f));
						} else if (charCode < 0xd800 || charCode >= 0xe000) {
							buf.push(0xe0 | (charCode >> 12), 0x80 | ((charCode >> 6) & 0x3f), 0x80 | (charCode & 0x3f));
						} else {
							i++;
							charCode = 0x10000 + (((charCode & 0x3ff) << 10) | (str.charCodeAt(i) & 0x3ff));
							buf.push(
								0xf0 | (charCode >> 18),
								0x80 | ((charCode >> 12) & 0x3f),
								0x80 | ((charCode >> 6) & 0x3f),
								0x80 | (charCode & 0x3f)
							);
						}
					}
					return new Uint8Array(buf);
				}
			};
		}
		
		if (typeof TextDecoder === 'undefined') {
			globalThis.TextDecoder = class TextDecoder {
				constructor(encoding = 'utf-8') {
					this.encoding = encoding;
				}
				decode(uint8Array) {
					const bytes = uint8Array || new Uint8Array(0);
					let result = '';
					let i = 0;
					while (i < bytes.length) {
						const byte1 = bytes[i++];
						if (byte1 < 0x80) {
							result += String.fromCharCode(byte1);
						} else if (byte1 < 0xe0) {
							const byte2 = bytes[i++];
							result += String.fromCharCode(((byte1 & 0x1f) << 6) | (byte2 & 0x3f));
						} else if (byte1 < 0xf0) {
							const byte2 = bytes[i++];
							const byte3 = bytes[i++];
							result += String.fromCharCode(((byte1 & 0x0f) << 12) | ((byte2 & 0x3f) << 6) | (byte3 & 0x3f));
						} else {
							const byte2 = bytes[i++];
							const byte3 = bytes[i++];
							const byte4 = bytes[i++];
							let codePoint = ((byte1 & 0x07) << 18) | ((byte2 & 0x3f) << 12) | ((byte3 & 0x3f) << 6) | (byte4 & 0x3f);
							codePoint -= 0x10000;
							result += String.fromCharCode(0xd800 + (codePoint >> 10), 0xdc00 + (codePoint & 0x3ff));
						}
					}
					return result;
				}
			};
		}
	`)
	defer result.Free()

	if result.IsException() {
		exc := e.ctx.Exception()
		return fmt.Errorf("failed to setup polyfills: %v", exc.Error())
	}

	return nil
}

// executeBundle은 SSR 번들을 실행합니다
func (e *SSREngine) executeBundle() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	result := e.ctx.Eval(e.ssrBundle)
	defer result.Free()

	if result.IsException() {
		exc := e.ctx.Exception()
		return fmt.Errorf("failed to execute SSR bundle: %v", exc.Error())
	}

	return nil
}

// Render는 주어진 URL을 렌더링합니다 (서버 액션 포함)
func (e *SSREngine) Render(url string) (string, error) {
	return e.RenderWithData(url, nil)
}

// RenderWithData는 서버에서 fetch한 데이터와 함께 렌더링합니다
func (e *SSREngine) RenderWithData(url string, serverData map[string]interface{}) (string, error) {
	if !e.initialized {
		return "", fmt.Errorf("SSR engine not initialized")
	}

	e.mu.RLock()
	defer e.mu.RUnlock()

	// 서버 데이터를 전역에 주입
	if serverData != nil {
		if err := e.injectServerData(serverData); err != nil {
			log.Printf("[SSR] Warning: Failed to inject server data: %v", err)
		}
	}

	// renderApp 함수 가져오기
	globals := e.ctx.Globals()
	renderAppVal := globals.Get("renderApp")
	defer renderAppVal.Free()

	if !renderAppVal.IsFunction() {
		return "", fmt.Errorf("renderApp is not a function")
	}

	// 빈 context 객체 생성
	contextObj := e.ctx.Object()
	defer contextObj.Free()

	// URL 값 생성
	urlVal := e.ctx.String(url)
	defer urlVal.Free()

	// 함수 호출 (Invoke 사용)
	result := e.ctx.Invoke(renderAppVal, e.ctx.Undefined(), urlVal, contextObj)
	defer result.Free()

	if result.IsException() {
		exc := e.ctx.Exception()
		return "", fmt.Errorf("error calling renderApp: %v", exc.Error())
	}

	// SSR 렌더링된 body 컨텐츠
	bodyContent := result.String()

	// HTML 템플릿에 주입
	html := e.wrapWithHTML(bodyContent, serverData)
	return html, nil
}

// injectServerData는 서버에서 가져온 데이터를 JavaScript 전역에 주입합니다
func (e *SSREngine) injectServerData(data map[string]interface{}) error {
	// JSON으로 변환하여 한번에 파싱
	jsonBytes, err := json.Marshal(data)
	if err != nil {
		return fmt.Errorf("failed to marshal server data: %w", err)
	}

	// JavaScript로 주입
	script := fmt.Sprintf("globalThis.__SERVER_DATA__ = %s;", string(jsonBytes))
	result := e.ctx.Eval(script)
	defer result.Free()

	if result.IsException() {
		exc := e.ctx.Exception()
		return fmt.Errorf("failed to inject server data: %v", exc.Error())
	}

	return nil
}

// wrapWithHTML은 SSR 컨텐츠를 완전한 HTML 문서로 감쌉니다
func (e *SSREngine) wrapWithHTML(content string, serverData map[string]interface{}) string {
	// 서버 데이터를 JSON으로 직렬화
	serverDataJSON := "{}"
	if serverData != nil {
		if jsonBytes, err := json.Marshal(serverData); err == nil {
			serverDataJSON = string(jsonBytes)
		}
	}

	return fmt.Sprintf(`<!doctype html>
<html lang="ko">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <title>Ryllis Notes</title>
    <link rel="stylesheet" href="/index.css" />
    <script>window.__SERVER_DATA__ = %s;</script>
  </head>
  <body>
    <div id="root">%s</div>
    <script type="module" src="/main.js"></script>
  </body>
</html>`, serverDataJSON, content)
}

// Reload는 SSR 엔진을 다시 로드합니다 (개발 환경용)
func (e *SSREngine) Reload() error {
	e.mu.Lock()
	defer e.mu.Unlock()

	// 기존 context와 runtime 정리
	e.ctx.Close()
	e.rt.Close()

	e.initialized = false

	// 새 Runtime과 Context 생성
	e.rt = quickjs.NewRuntime()
	e.ctx = e.rt.NewContext()

	// SSR 번들 다시 로드
	if err := e.loadSSRBundle(); err != nil {
		return fmt.Errorf("failed to reload SSR bundle: %w", err)
	}

	// 글로벌 객체 재설정
	if err := e.setupGlobals(); err != nil {
		return fmt.Errorf("failed to setup globals: %w", err)
	}

	// SSR 스크립트 재실행
	if err := e.executeBundle(); err != nil {
		return fmt.Errorf("failed to execute bundle: %w", err)
	}

	e.initialized = true
	return nil
}

// Close는 SSR 엔진을 정리합니다
func (e *SSREngine) Close() {
	if e.ctx != nil {
		e.ctx.Close()
	}
	if e.rt != nil {
		e.rt.Close()
	}
}

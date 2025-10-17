package main

import (
	"encoding/json"
	"fmt"
	"html/template"
	"log"
	"net"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

type Renderer struct {
	sock          *RSock
	templateCache map[string]*template.Template
	ssrEngine     *SSREngine
	sockPath      string
	engineAddr    string
}

func main() {
	renderer, err := NewRenderer()
	if err != nil {
		log.Fatalf("Failed to create renderer: %v", err)
	}

	if err := renderer.Start(); err != nil {
		log.Fatalf("Failed to start renderer: %v", err)
	}

	// Graceful shutdown
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)
	<-sigChan

	log.Println("Shutting down renderer...")
	renderer.Stop()
}

func NewRenderer() (*Renderer, error) {
	// renderer.rsock 생성 (포트 9002)
	sock, err := NewRSock("renderer", 9002)
	if err != nil {
		return nil, fmt.Errorf("failed to create rsock: %w", err)
	}

	// engine 주소 읽기
	engineAddr, err := readSockAddress("./gateway/sock/engine.rsock")
	if err != nil {
		log.Printf("Warning: Could not read engine address: %v", err)
		engineAddr = "127.0.0.1:9001" // 기본값
	}

	renderer := &Renderer{
		sock:          sock,
		templateCache: make(map[string]*template.Template),
		sockPath:      filepath.Join("./gateway/sock", "renderer.rsock"),
		engineAddr:    engineAddr,
	}

	// 핸들러 등록
	renderer.registerHandlers()

	return renderer, nil
}

func (r *Renderer) registerHandlers() {
	// 렌더링 요청 처리
	r.sock.Register("/render", r.handleRender)

	// SSR 렌더링 요청 처리
	r.sock.Register("/ssr/render", r.handleSSRRender)

	// SSR 엔진 재로드 (개발용)
	r.sock.Register("/ssr/reload", r.handleSSRReload)

	// 템플릿 로드
	r.sock.Register("/template/load", r.handleLoadTemplate)

	// 헬스체크
	r.sock.Register("/health", r.handleHealth)
}

func (r *Renderer) handleRender(req *Request) (*Response, error) {
	var params struct {
		Template string                 `json:"template"`
		Data     map[string]interface{} `json:"data"`
		Backend  bool                   `json:"backend"` // Backend Processed Rendering 여부
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	// Backend Processed Rendering
	if params.Backend {
		backendData, err := r.fetchBackendData(params.Data)
		if err != nil {
			return &Response{
				StatusCode: 500,
				Error:      fmt.Sprintf("backend processing failed: %v", err),
			}, nil
		}
		// 백엔드 데이터를 기존 데이터와 병합
		for k, v := range backendData {
			params.Data[k] = v
		}
	}

	// 템플릿 렌더링
	html, err := r.renderTemplate(params.Template, params.Data)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("rendering failed: %v", err),
		}, nil
	}

	return &Response{
		StatusCode: 200,
		Data:       []byte(html),
	}, nil
}

func (r *Renderer) handleLoadTemplate(req *Request) (*Response, error) {
	var params struct {
		Name string `json:"name"`
		Path string `json:"path"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if err := r.loadTemplate(params.Name, params.Path); err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("failed to load template: %v", err),
		}, nil
	}

	result := map[string]string{
		"status": "success",
		"name":   params.Name,
	}

	data, _ := json.Marshal(result)
	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (r *Renderer) handleSSRRender(req *Request) (*Response, error) {
	var params struct {
		URL string `json:"url"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if r.ssrEngine == nil {
		return &Response{
			StatusCode: 503,
			Error:      "SSR engine not initialized",
		}, nil
	}

	// 서버 액션: URL에 따라 필요한 데이터를 Engine에서 fetch
	log.Printf("[Server Action] Fetching data for URL: %s", params.URL)
	serverData, err := r.fetchServerData(params.URL)
	if err != nil {
		log.Printf("[Server Action] Warning: Failed to fetch server data for %s: %v", params.URL, err)
		serverData = nil // 에러 시 빈 데이터로 계속 진행
	} else {
		log.Printf("[Server Action] Successfully fetched data for %s: %d keys", params.URL, len(serverData))
	}

	// SSR 렌더링 수행 (데이터 포함)
	html, err := r.ssrEngine.RenderWithData(params.URL, serverData)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("SSR rendering failed: %v", err),
		}, nil
	}

	return &Response{
		StatusCode: 200,
		Data:       []byte(html),
	}, nil
}

// fetchServerData는 URL에 따라 필요한 데이터를 Engine에서 가져옵니다 (서버 액션)
func (r *Renderer) fetchServerData(url string) (map[string]interface{}, error) {
	result := make(map[string]interface{})

	// URL 패턴에 따라 필요한 데이터 결정
	switch {
	case url == "/" || url == "":
		// 홈페이지: FrontPage 위키 문서
		log.Printf("[Server Action] Fetching FrontPage wiki document")
		frontPage, err := r.fetchFromEngine("/api/wiki/get", map[string]interface{}{
			"slug": "FrontPage",
		})
		if err == nil {
			result["initialPage"] = frontPage
			log.Printf("[Server Action] Got FrontPage document")
		} else {
			// FrontPage가 없으면 fallback 사용 (클라이언트에서 처리)
			log.Printf("[Server Action] FrontPage not found, will use fallback")
		}

	case url == "/blog":
		// 블로그 목록
		posts, err := r.fetchFromEngine("/api/blog/list", map[string]interface{}{
			"limit":  50,
			"offset": 0,
		})
		if err == nil {
			result["posts"] = posts
		} else {
			log.Printf("[Server Action] Failed to fetch blog list: %v", err)
		}

	case url == "/wiki":
		// 위키 목록
		pages, err := r.fetchFromEngine("/api/wiki/list", map[string]interface{}{
			"limit":  100,
			"offset": 0,
		})
		if err == nil {
			result["pages"] = pages
		} else {
			log.Printf("[Server Action] Failed to fetch wiki list: %v", err)
		}

	case len(url) > 6 && url[:6] == "/blog/":
		// 블로그 상세: /blog/:id
		postID := url[6:]
		if postID != "new" && postID != "" {
			// 슬래시로 분리된 경우 첫 번째 부분만 사용 (/blog/:id/edit 등)
			if idx := strings.Index(postID, "/"); idx != -1 {
				postID = postID[:idx]
			}

			// ID를 숫자로 변환
			var postIDNum int
			if _, err := fmt.Sscanf(postID, "%d", &postIDNum); err == nil {
				post, err := r.fetchFromEngine("/api/blog/get", map[string]interface{}{
					"id": postIDNum,
				})
				if err == nil {
					result["post"] = post
					log.Printf("[Server Action] Got blog post %d", postIDNum)
				} else {
					log.Printf("[Server Action] Failed to fetch blog post %s: %v", postID, err)
				}
			} else {
				log.Printf("[Server Action] Invalid blog post ID: %s", postID)
			}
		}

	case len(url) > 6 && url[:6] == "/wiki/":
		// 위키 상세: /wiki/:slug
		slug := url[6:]
		if slug != "new" && slug != "" {
			// 슬래시로 분리된 경우 첫 번째 부분만 사용 (/wiki/:slug/edit 등)
			if idx := strings.Index(slug, "/"); idx != -1 {
				slug = slug[:idx]
			}

			page, err := r.fetchFromEngine("/api/wiki/get", map[string]interface{}{
				"slug": slug,
			})
			if err == nil {
				result["page"] = page
				log.Printf("[Server Action] Got wiki page '%s'", slug)
			} else {
				log.Printf("[Server Action] Failed to fetch wiki page %s: %v", slug, err)
			}
		}
	}

	return result, nil
}

// fetchFromEngine은 Engine에서 데이터를 가져옵니다
func (r *Renderer) fetchFromEngine(route string, params map[string]interface{}) (interface{}, error) {
	// Engine 주소 확인
	if r.engineAddr == "" {
		return nil, fmt.Errorf("engine address not configured")
	}

	// 요청 payload 생성
	payload, err := json.Marshal(params)
	if err != nil {
		return nil, fmt.Errorf("failed to marshal params: %w", err)
	}

	// Engine에 RSock 요청
	resp, err := r.sendToEngine(route, payload)
	if err != nil {
		return nil, fmt.Errorf("engine request failed: %w", err)
	}

	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("engine returned status %d: %s", resp.StatusCode, resp.Error)
	}

	// 응답 파싱
	var result interface{}
	if err := json.Unmarshal(resp.Data, &result); err != nil {
		return nil, fmt.Errorf("failed to parse response: %w", err)
	}

	return result, nil
}

// sendToEngine은 Engine으로 RSock 요청을 보냅니다
func (r *Renderer) sendToEngine(route string, payload []byte) (*RSockResponse, error) {
	return sendToRSock(r.engineAddr, route, payload)
}

// RSockResponse는 RSock 응답 구조체입니다
type RSockResponse struct {
	StatusCode int
	Data       []byte
	Error      string
}

// sendToRSock는 RSock 프로토콜로 통신합니다
func sendToRSock(addr, route string, payload []byte) (*RSockResponse, error) {
	// UDP 연결
	udpAddr, err := net.ResolveUDPAddr("udp", addr)
	if err != nil {
		return nil, fmt.Errorf("failed to resolve address: %w", err)
	}

	conn, err := net.DialUDP("udp", nil, udpAddr)
	if err != nil {
		return nil, fmt.Errorf("failed to dial UDP: %w", err)
	}
	defer conn.Close()

	// 패킷 생성
	packet := encodeRSockPacket(route, payload)

	// 전송
	if _, err := conn.Write(packet); err != nil {
		return nil, fmt.Errorf("failed to send packet: %w", err)
	}

	// 응답 대기 (타임아웃 5초)
	conn.SetReadDeadline(time.Now().Add(5 * time.Second))

	buffer := make([]byte, 65535)
	n, err := conn.Read(buffer)
	if err != nil {
		return nil, fmt.Errorf("failed to read response: %w", err)
	}

	// 응답 파싱
	return parseRSockResponse(buffer[:n])
}

func encodeRSockPacket(route string, payload []byte) []byte {
	routeBytes := []byte(route)
	packet := make([]byte, 2+len(routeBytes)+len(payload))

	packet[0] = byte(len(routeBytes) >> 8)
	packet[1] = byte(len(routeBytes))
	copy(packet[2:], routeBytes)
	copy(packet[2+len(routeBytes):], payload)

	return packet
}

func parseRSockResponse(data []byte) (*RSockResponse, error) {
	if len(data) < 4 {
		return nil, fmt.Errorf("response too short")
	}

	statusCode := int(data[0])<<8 | int(data[1])
	errorLen := int(data[2])<<8 | int(data[3])

	if len(data) < 4+errorLen {
		return nil, fmt.Errorf("invalid response format")
	}

	errorMsg := string(data[4 : 4+errorLen])
	responseData := data[4+errorLen:]

	return &RSockResponse{
		StatusCode: statusCode,
		Data:       responseData,
		Error:      errorMsg,
	}, nil
}

func (r *Renderer) handleSSRReload(req *Request) (*Response, error) {
	if r.ssrEngine == nil {
		return &Response{
			StatusCode: 503,
			Error:      "SSR engine not initialized",
		}, nil
	}

	if err := r.ssrEngine.Reload(); err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("failed to reload SSR engine: %v", err),
		}, nil
	}

	result := map[string]string{
		"status": "reloaded",
	}

	data, _ := json.Marshal(result)
	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (r *Renderer) handleHealth(req *Request) (*Response, error) {
	ssrStatus := "disabled"
	if r.ssrEngine != nil {
		ssrStatus = "enabled"
	}

	result := map[string]interface{}{
		"status":         "healthy",
		"templates":      len(r.templateCache),
		"ssr":            ssrStatus,
		"engine_address": r.engineAddr,
	}

	data, _ := json.Marshal(result)
	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (r *Renderer) loadTemplate(name, path string) error {
	tmpl, err := template.ParseFiles(path)
	if err != nil {
		return err
	}

	r.templateCache[name] = tmpl
	return nil
}

func (r *Renderer) renderTemplate(name string, data map[string]interface{}) (string, error) {
	tmpl, exists := r.templateCache[name]
	if !exists {
		return "", fmt.Errorf("template not found: %s", name)
	}

	var buf []byte
	writer := &byteWriter{buf: buf}

	if err := tmpl.Execute(writer, data); err != nil {
		return "", err
	}

	return string(writer.buf), nil
}

func (r *Renderer) fetchBackendData(params map[string]interface{}) (map[string]interface{}, error) {
	// engine에 데이터 요청
	// 실제로는 RSock를 통해 engine과 통신

	log.Printf("Fetching backend data from engine at %s", r.engineAddr)

	// 간소화: 실제로는 engine.rsock을 통해 통신
	// 여기서는 mock 데이터 반환
	backendData := map[string]interface{}{
		"timestamp":      "2025-10-11T12:00:00Z",
		"backend_status": "processed",
	}

	return backendData, nil
}

func (r *Renderer) Start() error {
	log.Println("Starting Anemone Renderer...")

	// SSR 엔진 초기화
	log.Println("Initializing SSR engine...")
	ssrEngine, err := NewSSREngine()
	if err != nil {
		log.Printf("Warning: Failed to initialize SSR engine: %v", err)
		log.Println("SSR rendering will be disabled. Run 'cd renderer/react && npm run build:ssr' to enable SSR")
	} else {
		r.ssrEngine = ssrEngine
		log.Println("SSR engine initialized successfully")
	}

	// 기본 템플릿 로드
	if err := r.loadDefaultTemplates(); err != nil {
		log.Printf("Warning: Failed to load default templates: %v", err)
	}

	// sock 파일 생성
	if err := r.createSockFile(); err != nil {
		return fmt.Errorf("failed to create sock file: %w", err)
	}

	log.Printf("Renderer socket created: %s", r.sock.GetAddress())
	log.Printf("Socket file: %s", r.sockPath)

	// RSock 서버 시작
	go func() {
		if err := r.sock.Start(); err != nil {
			log.Printf("RSock server error: %v", err)
		}
	}()

	log.Println("Renderer started successfully")
	return nil
}

func (r *Renderer) Stop() {
	log.Println("Stopping renderer...")

	// sock 파일 삭제
	if err := os.Remove(r.sockPath); err != nil && !os.IsNotExist(err) {
		log.Printf("Failed to remove sock file: %v", err)
	}

	// RSock 종료
	if err := r.sock.Close(); err != nil {
		log.Printf("Failed to close rsock: %v", err)
	}

	log.Println("Renderer stopped")
}

func (r *Renderer) createSockFile() error {
	sockDir := filepath.Dir(r.sockPath)
	if err := os.MkdirAll(sockDir, 0755); err != nil {
		return err
	}

	sockInfo := map[string]string{
		"name":    "renderer",
		"address": r.sock.GetAddress(),
		"type":    "rsock",
	}

	data, err := json.Marshal(sockInfo)
	if err != nil {
		return err
	}

	return os.WriteFile(r.sockPath, data, 0644)
}

func (r *Renderer) loadDefaultTemplates() error {
	templatesDir := os.Getenv("ANEMONE_TEMPLATES_PATH")
	if templatesDir == "" {
		// 기본적으로 Vite 빌드 결과물 사용
		templatesDir = "./renderer/react/dist"
	}

	// 템플릿 디렉토리가 없으면 에러 반환
	if _, err := os.Stat(templatesDir); os.IsNotExist(err) {
		log.Printf("Warning: Templates directory does not exist: %s", templatesDir)
		log.Printf("Run 'cd renderer/react && npm run build' to generate templates")
		return nil
	}

	// 템플릿 파일 로드
	return filepath.Walk(templatesDir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}

		if !info.IsDir() && filepath.Ext(path) == ".html" {
			name := filepath.Base(path)
			if err := r.loadTemplate(name, path); err != nil {
				log.Printf("Failed to load template %s: %v", name, err)
			} else {
				log.Printf("Loaded template: %s", name)
			}
		}

		return nil
	})
}

func readSockAddress(sockPath string) (string, error) {
	data, err := os.ReadFile(sockPath)
	if err != nil {
		return "", err
	}

	var sockInfo map[string]string
	if err := json.Unmarshal(data, &sockInfo); err != nil {
		return "", err
	}

	return sockInfo["address"], nil
}

// byteWriter는 template.Execute를 위한 Writer 구현
type byteWriter struct {
	buf []byte
}

func (w *byteWriter) Write(p []byte) (n int, err error) {
	w.buf = append(w.buf, p...)
	return len(p), nil
}

// RSock 간소화 버전 (vendor/rsock 참조)
type RSock struct {
	Name     string
	addr     string
	conn     *net.UDPConn
	handlers map[string]func(*Request) (*Response, error)
	running  bool
}

type Request struct {
	Route   string
	Payload []byte
}

type Response struct {
	StatusCode int
	Data       []byte
	Error      string
}

func NewRSock(name string, port int) (*RSock, error) {
	addr, err := net.ResolveUDPAddr("udp", fmt.Sprintf("127.0.0.1:%d", port))
	if err != nil {
		return nil, err
	}

	conn, err := net.ListenUDP("udp", addr)
	if err != nil {
		return nil, err
	}

	return &RSock{
		Name:     name,
		addr:     fmt.Sprintf("127.0.0.1:%d", port),
		conn:     conn,
		handlers: make(map[string]func(*Request) (*Response, error)),
	}, nil
}

func (rs *RSock) Register(route string, handler func(*Request) (*Response, error)) {
	rs.handlers[route] = handler
}

func (rs *RSock) Start() error {
	rs.running = true
	log.Printf("RSock %s listening on %s", rs.Name, rs.addr)

	buffer := make([]byte, 65535)
	for rs.running {
		n, remoteAddr, err := rs.conn.ReadFromUDP(buffer)
		if err != nil {
			if !rs.running {
				break
			}
			continue
		}

		go rs.handleRequest(buffer[:n], remoteAddr)
	}

	return nil
}

func (rs *RSock) handleRequest(data []byte, remoteAddr *net.UDPAddr) {
	// 패킷 파싱
	if len(data) < 2 {
		return
	}

	routeLen := int(data[0])<<8 | int(data[1])
	if len(data) < 2+routeLen {
		return
	}

	route := string(data[2 : 2+routeLen])
	payload := data[2+routeLen:]

	// 핸들러 실행
	handler, exists := rs.handlers[route]
	if !exists {
		rs.sendResponse(&Response{StatusCode: 404, Error: "route not found"}, remoteAddr)
		return
	}

	req := &Request{Route: route, Payload: payload}
	resp, err := handler(req)
	if err != nil {
		rs.sendResponse(&Response{StatusCode: 500, Error: err.Error()}, remoteAddr)
		return
	}

	rs.sendResponse(resp, remoteAddr)
}

func (rs *RSock) sendResponse(resp *Response, addr *net.UDPAddr) {
	// 응답 인코딩
	// Format: [2byte: status][2byte: error len][error][data]
	errorBytes := []byte(resp.Error)
	errorLen := len(errorBytes)

	response := make([]byte, 4+errorLen+len(resp.Data))
	response[0] = byte(resp.StatusCode >> 8)
	response[1] = byte(resp.StatusCode)
	response[2] = byte(errorLen >> 8)
	response[3] = byte(errorLen)
	copy(response[4:], errorBytes)
	copy(response[4+errorLen:], resp.Data)

	rs.conn.WriteToUDP(response, addr)
}

func (rs *RSock) Close() error {
	rs.running = false
	if rs.conn != nil {
		return rs.conn.Close()
	}
	return nil
}

func (rs *RSock) GetAddress() string {
	return rs.addr
}

package main

import (
	"encoding/json"
	"fmt"
	"io"
	"log"
	"net"
	"net/http"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
	"time"
)

type Gateway struct {
	server       *http.Server
	sockRegistry map[string]*SockInfo
	sockDir      string
}

type SockInfo struct {
	Name    string `json:"name"`
	Address string `json:"address"`
	Type    string `json:"type"`
}

func main() {
	gateway, err := NewGateway()
	if err != nil {
		log.Fatalf("Failed to create gateway: %v", err)
	}

	if err := gateway.Start(); err != nil {
		log.Fatalf("Failed to start gateway: %v", err)
	}

	// Graceful shutdown
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)
	<-sigChan

	log.Println("Shutting down gateway...")
	gateway.Stop()
}

func NewGateway() (*Gateway, error) {
	gateway := &Gateway{
		sockRegistry: make(map[string]*SockInfo),
		sockDir:      "./gateway/sock",
	}

	// HTTP 서버 설정
	mux := http.NewServeMux()
	mux.HandleFunc("/", gateway.handleRequest)

	gateway.server = &http.Server{
		Addr:         ":8080",
		Handler:      mux,
		ReadTimeout:  15 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	return gateway, nil
}

func (g *Gateway) Start() error {
	log.Println("Starting Anemone Gateway...")

	// sock 디렉토리 스캔
	if err := g.loadSocks(); err != nil {
		return fmt.Errorf("failed to load sockets: %w", err)
	}

	log.Printf("Loaded %d socket(s)", len(g.sockRegistry))
	for name, info := range g.sockRegistry {
		log.Printf("  - %s: %s (%s)", name, info.Address, info.Type)
	}

	// HTTP 서버 시작
	log.Printf("Gateway listening on %s", g.server.Addr)
	go func() {
		if err := g.server.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			log.Printf("HTTP server error: %v", err)
		}
	}()

	log.Println("Gateway started successfully")
	return nil
}

func (g *Gateway) Stop() {
	log.Println("Stopping gateway...")

	ctx, cancel := WithTimeout(Background(), 10*time.Second)
	defer cancel()

	if err := g.server.Shutdown(ctx); err != nil {
		log.Printf("Server shutdown error: %v", err)
	}

	log.Println("Gateway stopped")
}

func (g *Gateway) loadSocks() error {
	// sock 디렉토리 생성
	if err := os.MkdirAll(g.sockDir, 0755); err != nil {
		return err
	}

	// .rsock 파일 스캔
	return filepath.Walk(g.sockDir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}

		if !info.IsDir() && strings.HasSuffix(info.Name(), ".rsock") {
			data, err := os.ReadFile(path)
			if err != nil {
				log.Printf("Failed to read sock file %s: %v", path, err)
				return nil
			}

			var sockInfo SockInfo
			if err := json.Unmarshal(data, &sockInfo); err != nil {
				log.Printf("Failed to parse sock file %s: %v", path, err)
				return nil
			}

			g.sockRegistry[sockInfo.Name] = &sockInfo
			log.Printf("Registered socket: %s at %s", sockInfo.Name, sockInfo.Address)
		}

		return nil
	})
}

func (g *Gateway) handleRequest(w http.ResponseWriter, r *http.Request) {
	log.Printf("%s %s from %s", r.Method, r.URL.Path, r.RemoteAddr)

	// API 요청 처리
	if strings.HasPrefix(r.URL.Path, "/api/") {
		g.handleAPIRequest(w, r)
		return
	}

	// 정적 파일 처리 (확장자로 판별)
	if g.isStaticFile(r.URL.Path) {
		g.serveStaticFile(w, r)
		return
	}

	// SSR 또는 SPA fallback
	g.handlePageRequest(w, r)
}

func (g *Gateway) isStaticFile(path string) bool {
	// 정적 파일 확장자 목록
	staticExts := []string{
		".js", ".mjs", ".css", ".json",
		".png", ".jpg", ".jpeg", ".gif", ".svg", ".webp", ".ico",
		".woff", ".woff2", ".ttf", ".eot",
		".map",
	}

	for _, ext := range staticExts {
		if strings.HasSuffix(path, ext) {
			return true
		}
	}

	// /assets/ 경로도 정적 파일로 처리
	return strings.HasPrefix(path, "/assets/")
}

func (g *Gateway) handleAPIRequest(w http.ResponseWriter, r *http.Request) {
	// 1. engine sock에서 사이트 명단 조회
	engineSock, exists := g.sockRegistry["engine"]
	if !exists {
		g.sendError(w, http.StatusServiceUnavailable, "engine socket not available")
		return
	}

	// API 경로를 engine으로 전달 (전체 경로 유지)
	apiPath := r.URL.Path

	// 요청 본문 읽기
	var payload []byte
	if r.Method == "POST" || r.Method == "PUT" || r.Method == "DELETE" {
		var err error
		payload, err = io.ReadAll(r.Body)
		if err != nil {
			g.sendError(w, http.StatusBadRequest, "failed to read request body")
			return
		}
		defer r.Body.Close()
	} else {
		payload = []byte("{}")
	}

	log.Printf("Forwarding to engine: %s %s", r.Method, apiPath)

	// engine으로 요청 전송
	resp, err := g.sendToRSock(engineSock.Address, apiPath, payload)
	if err != nil {
		log.Printf("Engine request failed: %v", err)
		g.sendError(w, http.StatusInternalServerError, fmt.Sprintf("engine request failed: %v", err))
		return
	}

	// 응답 반환
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(resp.StatusCode)
	if resp.Error != "" {
		errorResp := map[string]string{"error": resp.Error}
		json.NewEncoder(w).Encode(errorResp)
	} else {
		w.Write(resp.Data)
	}

	log.Printf("API %s %s -> %d", r.Method, r.URL.Path, resp.StatusCode)
}

func (g *Gateway) handlePageRequest(w http.ResponseWriter, r *http.Request) {
	// SSR 시도
	rendererSock, hasRenderer := g.sockRegistry["renderer"]
	if hasRenderer {
		html, err := g.renderSSR(rendererSock, r.URL.Path)
		if err == nil {
			// SSR 성공
			w.Header().Set("Content-Type", "text/html; charset=utf-8")
			w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")
			w.WriteHeader(http.StatusOK)
			w.Write([]byte(html))
			log.Printf("SSR rendered: %s", r.URL.Path)
			return
		}
		log.Printf("SSR failed for %s: %v, falling back to SPA", r.URL.Path, err)
	}

	// SSR 실패 시 SPA fallback
	g.serveIndexHTML(w, r)
}

func (g *Gateway) renderSSR(rendererSock *SockInfo, url string) (string, error) {
	params := map[string]string{
		"url": url,
	}

	payload, _ := json.Marshal(params)

	resp, err := g.sendToRSock(rendererSock.Address, "/ssr/render", payload)
	if err != nil {
		return "", err
	}

	if resp.StatusCode != 200 {
		return "", fmt.Errorf("renderer returned status %d: %s", resp.StatusCode, resp.Error)
	}

	return string(resp.Data), nil
}

func (g *Gateway) serveIndexHTML(w http.ResponseWriter, r *http.Request) {
	indexPath := "./renderer/react/dist/index.html"

	data, err := os.ReadFile(indexPath)
	if err != nil {
		g.sendError(w, http.StatusInternalServerError, fmt.Sprintf("failed to read index.html: %v", err))
		return
	}

	// 캐싱 방지 헤더
	w.Header().Set("Content-Type", "text/html; charset=utf-8")
	w.Header().Set("Cache-Control", "no-cache, no-store, must-revalidate")
	w.Header().Set("Pragma", "no-cache")
	w.Header().Set("Expires", "0")
	w.WriteHeader(http.StatusOK)
	w.Write(data)

	log.Printf("Served SPA index.html for %s", r.URL.Path)
}

func (g *Gateway) findRoute(engineSock *SockInfo, method, path string) (map[string]interface{}, error) {
	// engine.rsock으로 라우트 조회 요청
	params := map[string]string{
		"method": method,
		"path":   path,
	}

	payload, _ := json.Marshal(params)

	// RSock 통신 (간소화)
	resp, err := g.sendToRSock(engineSock.Address, "/routes/find", payload)
	if err != nil {
		return nil, err
	}

	if resp.StatusCode != 200 {
		return nil, fmt.Errorf("engine returned status %d: %s", resp.StatusCode, resp.Error)
	}

	var result map[string]interface{}
	if err := json.Unmarshal(resp.Data, &result); err != nil {
		return nil, fmt.Errorf("failed to parse engine response: %w", err)
	}

	return result, nil
}

func (g *Gateway) renderPage(rendererSock *SockInfo, routeInfo map[string]interface{}) (string, error) {
	// renderer.rsock으로 렌더링 요청
	params := map[string]interface{}{
		"template": routeInfo["route"].(map[string]interface{})["template"],
		"data":     routeInfo,
		"backend":  true, // Backend Processed Rendering 활성화
	}

	payload, _ := json.Marshal(params)

	resp, err := g.sendToRSock(rendererSock.Address, "/render", payload)
	if err != nil {
		return "", err
	}

	if resp.StatusCode != 200 {
		return "", fmt.Errorf("renderer returned status %d: %s", resp.StatusCode, resp.Error)
	}

	return string(resp.Data), nil
}

func (g *Gateway) validateResponse(html string) error {
	// 응답 검증 로직
	if len(html) == 0 {
		return fmt.Errorf("empty response")
	}

	// 기본 HTML 태그 확인
	if !strings.Contains(html, "<html") && !strings.Contains(html, "<!DOCTYPE") {
		log.Printf("Warning: Response may not be valid HTML")
	}

	return nil
}

func (g *Gateway) sendToRSock(addr, route string, payload []byte) (*RSockResponse, error) {
	// UDP 소켓 통신 구현
	udpAddr, err := net.ResolveUDPAddr("udp", addr)
	if err != nil {
		return nil, fmt.Errorf("failed to resolve address: %w", err)
	}

	conn, err := net.DialUDP("udp", nil, udpAddr)
	if err != nil {
		return nil, fmt.Errorf("failed to dial UDP: %w", err)
	}
	defer conn.Close()

	// RSock 프로토콜로 패킷 생성
	packet := encodeRSockPacket(route, payload)

	// 패킷 전송
	_, err = conn.Write(packet)
	if err != nil {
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

func (g *Gateway) sendError(w http.ResponseWriter, statusCode int, message string) {
	log.Printf("Error response: %d - %s", statusCode, message)

	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(statusCode)

	errorResp := map[string]interface{}{
		"error":  message,
		"status": statusCode,
	}

	json.NewEncoder(w).Encode(errorResp)
}

// RSock 프로토콜 관련
type RSockResponse struct {
	StatusCode int
	Data       []byte
	Error      string
}

func encodeRSockPacket(route string, payload []byte) []byte {
	// RSock 패킷 인코딩
	// Format: [2byte: route length][route][payload]
	routeBytes := []byte(route)
	packet := make([]byte, 2+len(routeBytes)+len(payload))

	// route length (big endian)
	packet[0] = byte(len(routeBytes) >> 8)
	packet[1] = byte(len(routeBytes))

	// route
	copy(packet[2:], routeBytes)

	// payload
	copy(packet[2+len(routeBytes):], payload)

	return packet
}

func parseRSockResponse(data []byte) (*RSockResponse, error) {
	// RSock 응답 파싱
	// Format: [2byte: status code][2byte: error length][error string][data]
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

// context 패키지가 없으므로 간단히 구현
type Context interface {
	Deadline() (deadline time.Time, ok bool)
	Done() <-chan struct{}
	Err() error
	Value(key interface{}) interface{}
}

type cancelCtx struct {
	done chan struct{}
}

func (c *cancelCtx) Deadline() (time.Time, bool) {
	return time.Time{}, false
}

func (c *cancelCtx) Done() <-chan struct{} {
	return c.done
}

func (c *cancelCtx) Err() error {
	select {
	case <-c.done:
		return fmt.Errorf("context canceled")
	default:
		return nil
	}
}

func (c *cancelCtx) Value(key interface{}) interface{} {
	return nil
}

func WithTimeout(parent Context, timeout time.Duration) (Context, func()) {
	ctx := &cancelCtx{done: make(chan struct{})}
	cancel := func() {
		close(ctx.done)
	}

	go func() {
		time.Sleep(timeout)
		cancel()
	}()

	return ctx, cancel
}

func (g *Gateway) serveStaticFile(w http.ResponseWriter, r *http.Request) {
	// Vite 빌드 결과물의 assets 디렉토리에서 파일 찾기
	staticDir := "./renderer/react/dist"
	filePath := filepath.Join(staticDir, r.URL.Path)

	// 파일 존재 확인
	fileInfo, err := os.Stat(filePath)
	if os.IsNotExist(err) {
		log.Printf("Static file not found: %s", filePath)
		http.NotFound(w, r)
		return
	}
	if err != nil {
		log.Printf("Error accessing file %s: %v", filePath, err)
		g.sendError(w, http.StatusInternalServerError, "failed to access file")
		return
	}

	// 디렉토리인 경우 거부
	if fileInfo.IsDir() {
		log.Printf("Attempted to serve directory: %s", filePath)
		http.NotFound(w, r)
		return
	}

	// 파일 읽기
	data, err := os.ReadFile(filePath)
	if err != nil {
		log.Printf("Error reading file %s: %v", filePath, err)
		g.sendError(w, http.StatusInternalServerError, "failed to read file")
		return
	}

	// Content-Type 설정
	ext := filepath.Ext(filePath)
	contentType := "application/octet-stream"
	switch ext {
	case ".js", ".mjs":
		contentType = "application/javascript; charset=utf-8"
	case ".css":
		contentType = "text/css; charset=utf-8"
	case ".json":
		contentType = "application/json"
	case ".png":
		contentType = "image/png"
	case ".jpg", ".jpeg":
		contentType = "image/jpeg"
	case ".svg":
		contentType = "image/svg+xml"
	case ".woff":
		contentType = "font/woff"
	case ".woff2":
		contentType = "font/woff2"
	case ".ico":
		contentType = "image/x-icon"
	case ".html":
		contentType = "text/html; charset=utf-8"
	}

	// 정적 파일은 장기 캐싱 가능 (hash가 포함된 파일명)
	w.Header().Set("Content-Type", contentType)
	w.Header().Set("Cache-Control", "public, max-age=31536000, immutable")
	w.WriteHeader(http.StatusOK)
	w.Write(data)

	log.Printf("Served static file: %s (type: %s, size: %d bytes)", r.URL.Path, contentType, len(data))
}

func Background() Context {
	return &cancelCtx{done: make(chan struct{})}
}

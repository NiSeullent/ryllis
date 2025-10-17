package main

import (
	"bufio"
	"encoding/json"
	"fmt"
	"log"
	"net"
	"os"
	"os/signal"
	"path/filepath"
	"strings"
	"syscall"
)

// 외부 모듈 임포트 (로컬 경로 기반)
// 실제 환경에서는 go.mod의 replace 지시문으로 설정

type Engine struct {
	sock     *RSock    // vendor의 rsock
	compiler *Compiler // site의 compiler
	db       *Database // database connection
	sockPath string
}

func main() {
	engine, err := NewEngine()
	if err != nil {
		log.Fatalf("Failed to create engine: %v", err)
	}

	if err := engine.Start(); err != nil {
		log.Fatalf("Failed to start engine: %v", err)
	}

	// Graceful shutdown
	sigChan := make(chan os.Signal, 1)
	signal.Notify(sigChan, syscall.SIGINT, syscall.SIGTERM)
	<-sigChan

	log.Println("Shutting down engine...")
	engine.Stop()
}

func NewEngine() (*Engine, error) {
	// engine.rsock 생성 (포트 9001)
	sock, err := NewRSock("engine", 9001)
	if err != nil {
		return nil, fmt.Errorf("failed to create rsock: %w", err)
	}

	// 사이트 컴파일러 초기화
	basePath := os.Getenv("ANEMONE_SITE_PATH")
	if basePath == "" {
		basePath = "./site/sites" // 기본 경로
	}

	compiler := NewCompiler(basePath)

	// 데이터베이스 연결
	dbConnString := os.Getenv("DATABASE_URL")
	if dbConnString == "" {
		dbConnString = "host=localhost port=5432 user=postgres password=postgres dbname=blogs sslmode=disable"
	}

	db, err := NewDatabase(dbConnString)
	if err != nil {
		log.Printf("Warning: Database connection failed: %v", err)
		log.Println("Continuing without database support")
	}

	// sock 파일 경로
	sockPath := filepath.Join("./gateway/sock", "engine.rsock")

	engine := &Engine{
		sock:     sock,
		compiler: compiler,
		db:       db,
		sockPath: sockPath,
	}

	// 핸들러 등록
	engine.registerHandlers()

	return engine, nil
}

func (e *Engine) registerHandlers() {
	// 사이트 명단 조회 핸들러
	e.sock.Register("/sites/list", e.handleListSites)

	// 라우트 조회 핸들러
	e.sock.Register("/routes/list", e.handleListRoutes)

	// 특정 라우트 찾기
	e.sock.Register("/routes/find", e.handleFindRoute)

	// 사이트 컴파일
	e.sock.Register("/sites/compile", e.handleCompileSites)

	// Blog API 핸들러
	e.sock.Register("/api/blog/list", e.handleBlogList)
	e.sock.Register("/api/blog/get", e.handleBlogGet)
	e.sock.Register("/api/blog/create", e.handleBlogCreate)
	e.sock.Register("/api/blog/update", e.handleBlogUpdate)
	e.sock.Register("/api/blog/delete", e.handleBlogDelete)
	e.sock.Register("/api/blog/search", e.handleBlogSearch)

	// Wiki API 핸들러
	e.sock.Register("/api/wiki/list", e.handleWikiList)
	e.sock.Register("/api/wiki/get", e.handleWikiGet)
	e.sock.Register("/api/wiki/create", e.handleWikiCreate)
	e.sock.Register("/api/wiki/update", e.handleWikiUpdate)
	e.sock.Register("/api/wiki/history", e.handleWikiHistory)
	e.sock.Register("/api/wiki/search", e.handleWikiSearch)

	// Auth API 핸들러
	e.sock.Register("/api/auth/login", e.handleLogin)
	e.sock.Register("/api/auth/register", e.handleRegister)
	e.sock.Register("/api/auth/logout", e.handleLogout)
	e.sock.Register("/api/auth/validate", e.handleValidateToken)

	// User API 핸들러
	e.sock.Register("/api/users/profile/get", e.handleGetProfile)
	e.sock.Register("/api/users/profile/update", e.handleUpdateProfile)
	e.sock.Register("/api/users/password", e.handleChangePassword)

	// Admin API 핸들러
	e.sock.Register("/api/admin/users", e.handleGetAllUsers)
	e.sock.Register("/api/admin/users/block", e.handleBlockUser)
	e.sock.Register("/api/admin/users/unblock", e.handleUnblockUser)
	e.sock.Register("/api/admin/users/warn", e.handleWarnUser)
	e.sock.Register("/api/admin/users/role", e.handleUpdateUserRole)
	e.sock.Register("/api/admin/blocked", e.handleGetBlockedUsers)

	// ACL API 핸들러
	e.sock.Register("/api/admin/acl", e.handleGetACLRules)

	// Recent API 핸들러
	e.sock.Register("/api/recent/posts", e.handleRecentPosts)
	e.sock.Register("/api/recent/wiki", e.handleRecentWiki)

	// Wiki utility API 핸들러
	e.sock.Register("/api/wiki/title-to-slug", e.handleTitleToSlug)
	e.sock.Register("/api/admin/acl/add", e.handleAddACLRule)
	e.sock.Register("/api/admin/acl/delete", e.handleDeleteACLRule)
	e.sock.Register("/api/admin/acl/check", e.handleCheckPermission)

	// Search API 핸들러
	e.sock.Register("/api/search/popular", e.handlePopularSearches)
}

func (e *Engine) handleListSites(req *Request) (*Response, error) {
	sites := e.compiler.GetRegistry().GetAll()

	data, err := json.Marshal(sites)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("failed to marshal sites: %v", err),
		}, nil
	}

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleListRoutes(req *Request) (*Response, error) {
	routes := e.compiler.GetRegistry().GetAllRoutes()

	data, err := json.Marshal(routes)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("failed to marshal routes: %v", err),
		}, nil
	}

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleFindRoute(req *Request) (*Response, error) {
	var params struct {
		Method string `json:"method"`
		Path   string `json:"path"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	route, site, err := e.compiler.GetRegistry().FindRoute(params.Method, params.Path)
	if err != nil {
		return &Response{
			StatusCode: 404,
			Error:      err.Error(),
		}, nil
	}

	result := map[string]interface{}{
		"route": route,
		"site":  site,
	}

	data, err := json.Marshal(result)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      "failed to marshal result",
		}, nil
	}

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleCompileSites(req *Request) (*Response, error) {
	var params struct {
		Directory string `json:"directory"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if params.Directory == "" {
		params.Directory = "."
	}

	if err := e.compiler.CompileDirectory(params.Directory); err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("compilation failed: %v", err),
		}, nil
	}

	if err := e.compiler.Validate(); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("validation failed: %v", err),
		}, nil
	}

	count := e.compiler.GetRegistry().Count()
	result := map[string]interface{}{
		"status": "success",
		"count":  count,
	}

	data, err := json.Marshal(result)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      "failed to marshal result",
		}, nil
	}

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) Start() error {
	log.Println("Starting Anemone Engine...")

	// 초기 사이트 컴파일
	log.Println("Compiling sites...")
	if err := e.compiler.CompileDirectory("."); err != nil {
		return fmt.Errorf("initial compilation failed: %w", err)
	}

	if err := e.compiler.Validate(); err != nil {
		return fmt.Errorf("validation failed: %w", err)
	}

	log.Printf("Compiled %d site(s)", e.compiler.GetRegistry().Count())

	// sock 파일 생성 (소켓 정보 저장)
	if err := e.createSockFile(); err != nil {
		return fmt.Errorf("failed to create sock file: %w", err)
	}

	log.Printf("Engine socket created: %s", e.sock.GetAddress())
	log.Printf("Socket file: %s", e.sockPath)

	// RSock 서버 시작 (고루틴으로)
	go func() {
		if err := e.sock.Start(); err != nil {
			log.Printf("RSock server error: %v", err)
		}
	}()

	log.Println("Engine started successfully")
	return nil
}

func (e *Engine) Stop() {
	log.Println("Stopping engine...")

	// 데이터베이스 연결 종료
	if e.db != nil {
		if err := e.db.Close(); err != nil {
			log.Printf("Failed to close database: %v", err)
		}
	}

	// sock 파일 삭제
	if err := os.Remove(e.sockPath); err != nil && !os.IsNotExist(err) {
		log.Printf("Failed to remove sock file: %v", err)
	}

	// RSock 종료
	if err := e.sock.Close(); err != nil {
		log.Printf("Failed to close rsock: %v", err)
	}

	log.Println("Engine stopped")
}

func (e *Engine) createSockFile() error {
	// sock 디렉토리 생성
	sockDir := filepath.Dir(e.sockPath)
	if err := os.MkdirAll(sockDir, 0755); err != nil {
		return err
	}

	// 소켓 정보를 JSON으로 저장
	sockInfo := map[string]string{
		"name":    "engine",
		"address": e.sock.GetAddress(),
		"type":    "rsock",
	}

	data, err := json.Marshal(sockInfo)
	if err != nil {
		return err
	}

	return os.WriteFile(e.sockPath, data, 0644)
}

// 여기서부터는 vendor와 site 모듈을 단순화해서 포함
// 실제로는 별도 패키지로 import

// RSock 구조체 (vendor/rsock 간소화 버전)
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

// Compiler 구조체 (site/compiler 간소화 버전)
type Compiler struct {
	basePath string
	registry *Registry
}

func NewCompiler(basePath string) *Compiler {
	return &Compiler{
		basePath: basePath,
		registry: NewRegistry(),
	}
}

func (c *Compiler) CompileDirectory(dir string) error {
	// .ruststx 파일 검색 및 컴파일
	searchPath := filepath.Join(c.basePath, dir)

	return filepath.Walk(searchPath, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}

		// .ruststx 파일만 처리
		if !info.IsDir() && filepath.Ext(path) == ".ruststx" {
			if err := c.compileFile(path); err != nil {
				return fmt.Errorf("failed to compile %s: %w", path, err)
			}
		}

		return nil
	})
}

func (c *Compiler) compileFile(filePath string) error {
	file, err := os.Open(filePath)
	if err != nil {
		return err
	}
	defer file.Close()

	site := &SiteInfo{
		Routes: []RouteInfo{},
		Config: make(map[string]string),
	}

	scanner := bufio.NewScanner(file)
	var currentSection string
	var currentRoute *RouteInfo

	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())

		// 빈 줄이나 주석 무시
		if line == "" || strings.HasPrefix(line, "//") {
			continue
		}

		// @site 섹션 시작
		if strings.HasPrefix(line, "@site") {
			currentSection = "site"
			continue
		}

		// @route 섹션 시작
		if strings.HasPrefix(line, "@route") {
			parts := strings.Fields(line)
			if len(parts) >= 3 {
				currentRoute = &RouteInfo{
					Method: strings.ToUpper(parts[1]),
					Path:   parts[2],
				}
				currentSection = "route"
			}
			continue
		}

		// 섹션 종료
		if line == "}" {
			if currentSection == "route" && currentRoute != nil {
				site.Routes = append(site.Routes, *currentRoute)
				currentRoute = nil
			}
			currentSection = ""
			continue
		}

		// 속성 파싱
		if strings.Contains(line, ":") {
			parts := strings.SplitN(line, ":", 2)
			if len(parts) == 2 {
				key := strings.TrimSpace(parts[0])
				value := strings.Trim(strings.TrimSpace(parts[1]), "\"")

				switch currentSection {
				case "site":
					switch key {
					case "name":
						site.Name = value
					case "description":
						site.Description = value
					default:
						site.Config[key] = value
					}
				case "route":
					if currentRoute != nil {
						switch key {
						case "handler":
							currentRoute.Handler = value
						case "template":
							currentRoute.Template = value
						case "middleware":
							middlewares := strings.Split(value, ",")
							for i := range middlewares {
								middlewares[i] = strings.TrimSpace(middlewares[i])
							}
							currentRoute.Middleware = middlewares
						}
					}
				}
			}
		}
	}

	if err := scanner.Err(); err != nil {
		return err
	}

	// 레지스트리에 등록
	return c.registry.Register(site)
}

func (c *Compiler) Validate() error {
	return nil
}

func (c *Compiler) GetRegistry() *Registry {
	return c.registry
}

// Registry 구조체 (site/registry 간소화 버전)
type Registry struct {
	sites map[string]*SiteInfo
}

type SiteInfo struct {
	Name        string            `json:"name"`
	Description string            `json:"description"`
	Routes      []RouteInfo       `json:"routes"`
	Config      map[string]string `json:"config"`
}

type RouteInfo struct {
	Method     string   `json:"method"`
	Path       string   `json:"path"`
	Handler    string   `json:"handler"`
	Template   string   `json:"template,omitempty"`
	Middleware []string `json:"middleware,omitempty"`
}

func NewRegistry() *Registry {
	return &Registry{
		sites: make(map[string]*SiteInfo),
	}
}

func (r *Registry) GetAll() []*SiteInfo {
	sites := make([]*SiteInfo, 0, len(r.sites))
	for _, site := range r.sites {
		sites = append(sites, site)
	}
	return sites
}

func (r *Registry) GetAllRoutes() []RouteInfo {
	var routes []RouteInfo
	for _, site := range r.sites {
		routes = append(routes, site.Routes...)
	}
	return routes
}

func (r *Registry) FindRoute(method, path string) (*RouteInfo, *SiteInfo, error) {
	// 먼저 정확한 경로 매칭을 시도
	for _, site := range r.sites {
		for i := range site.Routes {
			if site.Routes[i].Method == method && site.Routes[i].Path == path {
				return &site.Routes[i], site, nil
			}
		}
	}

	// 정확한 매칭이 없으면 default 라우트를 찾음
	for _, site := range r.sites {
		for i := range site.Routes {
			if site.Routes[i].Method == method && site.Routes[i].Path == "default" {
				return &site.Routes[i], site, nil
			}
		}
	}

	return nil, nil, fmt.Errorf("route not found")
}

func (r *Registry) Count() int {
	return len(r.sites)
}

func (r *Registry) Register(site *SiteInfo) error {
	if site.Name == "" {
		return fmt.Errorf("site name is required")
	}

	// 사이트 이름을 키로 사용
	r.sites[site.Name] = site
	return nil
}

// ==================== Blog Handlers ====================

func (e *Engine) handleBlogList(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Limit  int `json:"limit"`
		Offset int `json:"offset"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		params.Limit = 10
		params.Offset = 0
	}

	if params.Limit <= 0 {
		params.Limit = 10
	}

	posts, err := e.db.GetAllPosts(params.Limit, params.Offset)
	if err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("database error: %v", err)}, nil
	}

	data, _ := json.Marshal(posts)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleBlogGet(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		ID int `json:"id"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	post, err := e.db.GetPostByID(params.ID)
	if err != nil {
		return &Response{StatusCode: 404, Error: "post not found"}, nil
	}

	data, _ := json.Marshal(post)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleBlogCreate(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var post BlogPost
	if err := json.Unmarshal(req.Payload, &post); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := e.db.CreatePost(&post); err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("failed to create post: %v", err)}, nil
	}

	data, _ := json.Marshal(post)
	return &Response{StatusCode: 201, Data: data}, nil
}

func (e *Engine) handleBlogUpdate(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var post BlogPost
	if err := json.Unmarshal(req.Payload, &post); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := e.db.UpdatePost(&post); err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("failed to update post: %v", err)}, nil
	}

	data, _ := json.Marshal(post)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleBlogDelete(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		ID int `json:"id"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := e.db.DeletePost(params.ID); err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("failed to delete post: %v", err)}, nil
	}

	result := map[string]string{"status": "success"}
	data, _ := json.Marshal(result)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleBlogSearch(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Keyword string `json:"keyword"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	// 검색어 로깅 (비동기로 실행하여 검색 속도에 영향 없음)
	go e.db.LogSearch(params.Keyword, nil, "")

	posts, err := e.db.SearchBlogPosts(params.Keyword)
	if err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("search failed: %v", err)}, nil
	}

	data, _ := json.Marshal(posts)
	return &Response{StatusCode: 200, Data: data}, nil
}

// ==================== Wiki Handlers ====================

func (e *Engine) handleWikiList(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Limit  int `json:"limit"`
		Offset int `json:"offset"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		params.Limit = 50
		params.Offset = 0
	}

	if params.Limit <= 0 {
		params.Limit = 50
	}

	pages, err := e.db.GetAllWikiPages(params.Limit, params.Offset)
	if err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("database error: %v", err)}, nil
	}

	data, _ := json.Marshal(pages)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleWikiGet(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Slug string `json:"slug"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	page, err := e.db.GetWikiBySlug(params.Slug)
	if err != nil {
		return &Response{StatusCode: 404, Error: "wiki page not found"}, nil
	}

	data, _ := json.Marshal(page)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleWikiCreate(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var page WikiPage
	if err := json.Unmarshal(req.Payload, &page); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := e.db.CreateWikiPage(&page); err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("failed to create wiki page: %v", err)}, nil
	}

	data, _ := json.Marshal(page)
	return &Response{StatusCode: 201, Data: data}, nil
}

func (e *Engine) handleWikiUpdate(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Page    WikiPage `json:"page"`
		Comment string   `json:"comment"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := e.db.UpdateWikiPage(&params.Page, params.Comment); err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("failed to update wiki page: %v", err)}, nil
	}

	data, _ := json.Marshal(params.Page)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleWikiHistory(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		WikiID int `json:"wiki_id"`
		Limit  int `json:"limit"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if params.Limit <= 0 {
		params.Limit = 20
	}

	history, err := e.db.GetWikiHistory(params.WikiID, params.Limit)
	if err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("failed to get history: %v", err)}, nil
	}

	data, _ := json.Marshal(history)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleWikiSearch(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Keyword string `json:"keyword"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	// 검색어 로깅 (비동기로 실행하여 검색 속도에 영향 없음)
	go e.db.LogSearch(params.Keyword, nil, "")

	pages, err := e.db.SearchWikiPages(params.Keyword)
	if err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("search failed: %v", err)}, nil
	}

	data, _ := json.Marshal(pages)
	return &Response{StatusCode: 200, Data: data}, nil
}

// ==================== Recent Handlers ====================

func (e *Engine) handleRecentPosts(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	// 최근 5개의 블로그 글 가져오기
	posts, err := e.db.GetAllPosts(5, 0)
	if err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("database error: %v", err)}, nil
	}

	data, _ := json.Marshal(posts)
	return &Response{StatusCode: 200, Data: data}, nil
}

func (e *Engine) handleRecentWiki(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	// 최근 5개의 위키 페이지 가져오기
	pages, err := e.db.GetAllWikiPages(5, 0)
	if err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("database error: %v", err)}, nil
	}

	data, _ := json.Marshal(pages)
	return &Response{StatusCode: 200, Data: data}, nil
}

// ==================== Wiki Utility Handlers ====================

func (e *Engine) handleTitleToSlug(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Titles []string `json:"titles"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	// 제목별 slug 매핑 생성
	result := make(map[string]string)

	for _, title := range params.Titles {
		// 제목으로 위키 페이지 검색
		pages, err := e.db.SearchWikiPages(title)
		if err != nil {
			continue
		}

		// 정확히 일치하는 제목 찾기
		for _, page := range pages {
			if page.Title == title {
				result[title] = page.Slug
				break
			}
		}
	}

	data, _ := json.Marshal(result)
	return &Response{StatusCode: 200, Data: data}, nil
}

// ==================== Search Handlers ====================

func (e *Engine) handlePopularSearches(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Limit int `json:"limit"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		params.Limit = 10
	}

	if params.Limit <= 0 {
		params.Limit = 10
	}

	searches, err := e.db.GetPopularSearches(params.Limit)
	if err != nil {
		return &Response{StatusCode: 500, Error: fmt.Sprintf("failed to get popular searches: %v", err)}, nil
	}

	data, _ := json.Marshal(searches)
	return &Response{StatusCode: 200, Data: data}, nil
}

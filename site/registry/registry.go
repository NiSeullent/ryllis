package registry

import (
	"encoding/json"
	"fmt"
	"sync"
)

// Registry는 사이트 명단을 관리합니다.
type Registry struct {
	sites map[string]*SiteInfo
	mu    sync.RWMutex
}

// SiteInfo는 등록된 사이트 정보입니다.
type SiteInfo struct {
	Name        string            `json:"name"`
	Description string            `json:"description"`
	Routes      []RouteInfo       `json:"routes"`
	Config      map[string]string `json:"config"`
}

// RouteInfo는 라우트 정보입니다.
type RouteInfo struct {
	Method     string   `json:"method"`
	Path       string   `json:"path"`
	Handler    string   `json:"handler"`
	Template   string   `json:"template,omitempty"`
	Middleware []string `json:"middleware,omitempty"`
}

// NewRegistry는 새로운 Registry 인스턴스를 생성합니다.
func NewRegistry() *Registry {
	return &Registry{
		sites: make(map[string]*SiteInfo),
	}
}

// Register는 사이트를 등록합니다.
func (r *Registry) Register(info *SiteInfo) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	if _, exists := r.sites[info.Name]; exists {
		return fmt.Errorf("site %s already registered", info.Name)
	}

	r.sites[info.Name] = info
	return nil
}

// Unregister는 사이트를 제거합니다.
func (r *Registry) Unregister(name string) error {
	r.mu.Lock()
	defer r.mu.Unlock()

	if _, exists := r.sites[name]; !exists {
		return fmt.Errorf("site %s not found", name)
	}

	delete(r.sites, name)
	return nil
}

// Get는 특정 사이트 정보를 반환합니다.
func (r *Registry) Get(name string) (*SiteInfo, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	site, exists := r.sites[name]
	if !exists {
		return nil, fmt.Errorf("site %s not found", name)
	}

	return site, nil
}

// GetAll은 모든 사이트 명단을 반환합니다.
func (r *Registry) GetAll() []*SiteInfo {
	r.mu.RLock()
	defer r.mu.RUnlock()

	sites := make([]*SiteInfo, 0, len(r.sites))
	for _, site := range r.sites {
		sites = append(sites, site)
	}

	return sites
}

// GetAllRoutes는 모든 라우트 명단을 반환합니다.
func (r *Registry) GetAllRoutes() []RouteInfo {
	r.mu.RLock()
	defer r.mu.RUnlock()

	var routes []RouteInfo
	for _, site := range r.sites {
		routes = append(routes, site.Routes...)
	}

	return routes
}

// FindRoute는 메서드와 경로로 라우트를 찾습니다.
func (r *Registry) FindRoute(method, path string) (*RouteInfo, *SiteInfo, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	for _, site := range r.sites {
		for _, route := range site.Routes {
			if route.Method == method && route.Path == path {
				return &route, site, nil
			}
		}
	}

	return nil, nil, fmt.Errorf("route not found: %s %s", method, path)
}

// ToJSON은 레지스트리를 JSON으로 직렬화합니다.
func (r *Registry) ToJSON() ([]byte, error) {
	r.mu.RLock()
	defer r.mu.RUnlock()

	return json.Marshal(r.sites)
}

// Count는 등록된 사이트 수를 반환합니다.
func (r *Registry) Count() int {
	r.mu.RLock()
	defer r.mu.RUnlock()

	return len(r.sites)
}

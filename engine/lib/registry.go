package lib

import (
	"fmt"
	"regexp"
	"strings"

	"engine/models"
)

// Registry stores all parsed sites and routes
type Registry struct {
	sites map[string]*models.SiteInfo
}

// NewRegistry creates a new registry
func NewRegistry() *Registry {
	return &Registry{
		sites: make(map[string]*models.SiteInfo),
	}
}

// Register registers a site in the registry
func (r *Registry) Register(site *models.SiteInfo) error {
	if site.Name == "" {
		return fmt.Errorf("site name is required")
	}

	r.sites[site.Name] = site
	return nil
}

// GetAll returns all registered sites
func (r *Registry) GetAll() []*models.SiteInfo {
	sites := make([]*models.SiteInfo, 0, len(r.sites))
	for _, site := range r.sites {
		sites = append(sites, site)
	}
	return sites
}

// GetAllRoutes returns all routes from all sites
func (r *Registry) GetAllRoutes() []models.RouteInfo {
	var routes []models.RouteInfo
	for _, site := range r.sites {
		routes = append(routes, site.Routes...)
	}
	return routes
}

// FindRoute finds a route by method and path
func (r *Registry) FindRoute(method, path string) (*models.RouteInfo, *models.SiteInfo, error) {
	// 먼저 정확한 경로 매칭을 시도
	for _, site := range r.sites {
		for i := range site.Routes {
			if site.Routes[i].Method == method && site.Routes[i].Path == path {
				return &site.Routes[i], site, nil
			}
		}
	}

	// 동적 경로 매칭 (:param 형태)
	for _, site := range r.sites {
		for i := range site.Routes {
			route := &site.Routes[i]
			if route.Method == method && matchPath(route.Path, path) {
				return route, site, nil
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

// matchPath checks if a route path pattern matches an actual path
func matchPath(pattern, path string) bool {
	// :param 형태를 정규식으로 변환
	regexPattern := "^" + regexp.QuoteMeta(pattern) + "$"
	regexPattern = strings.ReplaceAll(regexPattern, "\\:", ":")
	regexPattern = regexp.MustCompile(`:(\w+)`).ReplaceAllString(regexPattern, `([^/]+)`)

	matched, _ := regexp.MatchString(regexPattern, path)
	return matched
}

// Count returns the number of registered sites
func (r *Registry) Count() int {
	return len(r.sites)
}

// GetSite returns a site by name
func (r *Registry) GetSite(name string) (*models.SiteInfo, error) {
	site, exists := r.sites[name]
	if !exists {
		return nil, fmt.Errorf("site %s not found", name)
	}
	return site, nil
}

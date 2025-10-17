package models

// SiteInfo represents a site configuration
type SiteInfo struct {
	Name        string            `json:"name"`
	Description string            `json:"description"`
	Routes      []RouteInfo       `json:"routes"`
	Config      map[string]string `json:"config"`
}

// RouteInfo represents a route configuration
type RouteInfo struct {
	Method     string   `json:"method"`
	Path       string   `json:"path"`
	Handler    string   `json:"handler"`
	Template   string   `json:"template,omitempty"`
	StaticText string   `json:"static_text,omitempty"` // 정적 텍스트
	StaticHTML string   `json:"static_html,omitempty"` // 정적 HTML
	Middleware []string `json:"middleware,omitempty"`
}

// IsStatic returns true if the route serves static content
func (r *RouteInfo) IsStatic() bool {
	return r.StaticText != "" || r.StaticHTML != ""
}

// GetStaticContent returns the static content and its content type
func (r *RouteInfo) GetStaticContent() (content string, contentType string) {
	if r.StaticHTML != "" {
		return r.StaticHTML, "text/html"
	}
	if r.StaticText != "" {
		return r.StaticText, "text/plain"
	}
	return "", ""
}

package compiler

import (
	"fmt"
	"strings"

	"anemone-site/parser"
	"anemone-site/registry"
)

// Compiler는 파싱된 사이트를 레지스트리용 정보로 컴파일합니다.
type Compiler struct {
	parser   *parser.Parser
	registry *registry.Registry
}

// NewCompiler는 새로운 Compiler 인스턴스를 생성합니다.
func NewCompiler(basePath string) *Compiler {
	return &Compiler{
		parser:   parser.NewParser(basePath),
		registry: registry.NewRegistry(),
	}
}

// CompileFile은 단일 .ruststx 파일을 컴파일합니다.
func (c *Compiler) CompileFile(filename string) error {
	site, err := c.parser.ParseFile(filename)
	if err != nil {
		return fmt.Errorf("parse error: %w", err)
	}

	return c.registerSite(site)
}

// CompileDirectory는 디렉토리 내의 모든 .ruststx 파일을 컴파일합니다.
func (c *Compiler) CompileDirectory(dir string) error {
	sites, err := c.parser.ParseDirectory(dir)
	if err != nil {
		return fmt.Errorf("parse directory error: %w", err)
	}

	for _, site := range sites {
		if err := c.registerSite(site); err != nil {
			return err
		}
	}

	return nil
}

// registerSite는 사이트를 레지스트리에 등록합니다.
func (c *Compiler) registerSite(site *parser.Site) error {
	siteInfo := &registry.SiteInfo{
		Name:        site.Name,
		Description: site.Description,
		Routes:      make([]registry.RouteInfo, 0, len(site.Routes)),
		Config:      site.Config,
	}

	// 라우트 변환
	for _, route := range site.Routes {
		routeInfo := registry.RouteInfo{
			Method:     strings.ToUpper(route.Method),
			Path:       route.Path,
			Handler:    route.Handler,
			Template:   route.Template,
			Middleware: route.Middleware,
		}
		siteInfo.Routes = append(siteInfo.Routes, routeInfo)
	}

	return c.registry.Register(siteInfo)
}

// GetRegistry는 컴파일된 레지스트리를 반환합니다.
func (c *Compiler) GetRegistry() *registry.Registry {
	return c.registry
}

// Validate는 컴파일된 사이트의 유효성을 검증합니다.
func (c *Compiler) Validate() error {
	sites := c.registry.GetAll()

	if len(sites) == 0 {
		return fmt.Errorf("no sites registered")
	}

	// 중복 라우트 검사
	routeMap := make(map[string]bool)
	for _, site := range sites {
		for _, route := range site.Routes {
			key := fmt.Sprintf("%s:%s", route.Method, route.Path)
			if routeMap[key] {
				return fmt.Errorf("duplicate route: %s %s", route.Method, route.Path)
			}
			routeMap[key] = true
		}
	}

	return nil
}

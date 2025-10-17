package lib

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"strings"

	"engine/models"
)

// Parser parses .ruststx files
type Parser struct {
	basePath string
	registry *Registry
}

// NewParser creates a new parser
func NewParser(basePath string) *Parser {
	return &Parser{
		basePath: basePath,
		registry: NewRegistry(),
	}
}

// ParseDirectory parses all .ruststx files in a directory
func (p *Parser) ParseDirectory(dir string) error {
	searchPath := filepath.Join(p.basePath, dir)

	return filepath.Walk(searchPath, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}

		if !info.IsDir() && filepath.Ext(path) == ".ruststx" {
			if err := p.ParseFile(path); err != nil {
				return fmt.Errorf("failed to parse %s: %w", path, err)
			}
		}

		return nil
	})
}

// ParseFile parses a single .ruststx file
func (p *Parser) ParseFile(filePath string) error {
	file, err := os.Open(filePath)
	if err != nil {
		return err
	}
	defer file.Close()

	site := &models.SiteInfo{
		Routes: []models.RouteInfo{},
		Config: make(map[string]string),
	}

	scanner := bufio.NewScanner(file)
	var currentSection string
	var currentRoute *models.RouteInfo
	var staticContentBuilder strings.Builder
	var inStaticBlock bool
	var staticBlockType string // "text" or "html"

	for scanner.Scan() {
		line := scanner.Text()
		trimmedLine := strings.TrimSpace(line)

		// 빈 줄 처리
		if trimmedLine == "" {
			if inStaticBlock {
				staticContentBuilder.WriteString("\n")
			}
			continue
		}

		// 주석 무시
		if strings.HasPrefix(trimmedLine, "//") {
			continue
		}

		// @site 섹션 시작
		if strings.HasPrefix(trimmedLine, "@site") {
			currentSection = "site"
			continue
		}

		// @route 섹션 시작
		if strings.HasPrefix(trimmedLine, "@route") {
			parts := strings.Fields(trimmedLine)
			if len(parts) >= 3 {
				currentRoute = &models.RouteInfo{
					Method: strings.ToUpper(parts[1]),
					Path:   parts[2],
				}
				currentSection = "route"
				inStaticBlock = false
				staticContentBuilder.Reset()
			}
			continue
		}

		// 정적 컨텐츠 블록 시작
		if strings.HasPrefix(trimmedLine, "text:") {
			inStaticBlock = true
			staticBlockType = "text"
			staticContentBuilder.Reset()
			// "text:" 뒤의 내용도 포함
			content := strings.TrimSpace(strings.TrimPrefix(trimmedLine, "text:"))
			if content != "" && content != "{" {
				staticContentBuilder.WriteString(content)
			}
			continue
		}

		if strings.HasPrefix(trimmedLine, "html:") {
			inStaticBlock = true
			staticBlockType = "html"
			staticContentBuilder.Reset()
			// "html:" 뒤의 내용도 포함
			content := strings.TrimSpace(strings.TrimPrefix(trimmedLine, "html:"))
			if content != "" && content != "{" {
				staticContentBuilder.WriteString(content)
			}
			continue
		}

		// 섹션 종료
		if trimmedLine == "}" {
			// 정적 블록 종료
			if inStaticBlock && currentRoute != nil {
				content := staticContentBuilder.String()
				if staticBlockType == "html" {
					currentRoute.StaticHTML = content
				} else {
					currentRoute.StaticText = content
				}
				inStaticBlock = false
				staticContentBuilder.Reset()
				continue
			}

			// 라우트 섹션 종료
			if currentSection == "route" && currentRoute != nil {
				site.Routes = append(site.Routes, *currentRoute)
				currentRoute = nil
			}
			currentSection = ""
			continue
		}

		// 정적 컨텐츠 수집
		if inStaticBlock {
			if staticContentBuilder.Len() > 0 {
				staticContentBuilder.WriteString("\n")
			}
			staticContentBuilder.WriteString(line)
			continue
		}

		// 속성 파싱
		if strings.Contains(trimmedLine, ":") {
			parts := strings.SplitN(trimmedLine, ":", 2)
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
	return p.registry.Register(site)
}

// GetRegistry returns the parser's registry
func (p *Parser) GetRegistry() *Registry {
	return p.registry
}

// Validate validates the parsed configuration
func (p *Parser) Validate() error {
	// 기본 검증 로직
	sites := p.registry.GetAll()
	for _, site := range sites {
		if site.Name == "" {
			return fmt.Errorf("site name is required")
		}
		for _, route := range site.Routes {
			// 핸들러나 정적 컨텐츠 중 하나는 있어야 함
			if route.Handler == "" && !route.IsStatic() && route.Template == "" {
				return fmt.Errorf("route %s %s must have handler, template, or static content", route.Method, route.Path)
			}
		}
	}
	return nil
}

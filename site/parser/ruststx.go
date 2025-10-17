package parser

import (
	"bufio"
	"fmt"
	"os"
	"path/filepath"
	"strings"
)

// Site는 .ruststx 파일로부터 파싱된 사이트 정보입니다.
type Site struct {
	Name        string
	Description string
	Routes      map[string]*Route
	Middlewares []string
	Config      map[string]string
}

// Route는 사이트의 라우트 정보입니다.
type Route struct {
	Path       string
	Handler    string
	Method     string
	Template   string
	Middleware []string
}

// Parser는 .ruststx 파일을 파싱합니다.
type Parser struct {
	basePath string
}

// NewParser는 새로운 Parser 인스턴스를 생성합니다.
func NewParser(basePath string) *Parser {
	return &Parser{
		basePath: basePath,
	}
}

// ParseFile은 .ruststx 파일을 파싱합니다.
// 파일 형식:
//
//	@site {
//	  name: "MyApp"
//	  description: "My Application"
//	}
//
//	@route GET /home {
//	  handler: "HomeHandler"
//	  template: "home.html"
//	}
func (p *Parser) ParseFile(filename string) (*Site, error) {
	filePath := filepath.Join(p.basePath, filename)

	file, err := os.Open(filePath)
	if err != nil {
		return nil, fmt.Errorf("failed to open file: %w", err)
	}
	defer file.Close()

	site := &Site{
		Routes: make(map[string]*Route),
		Config: make(map[string]string),
	}

	scanner := bufio.NewScanner(file)
	var currentSection string
	var currentRoute *Route

	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())

		// 빈 줄이나 주석 무시
		if line == "" || strings.HasPrefix(line, "//") {
			continue
		}

		// 섹션 시작
		if strings.HasPrefix(line, "@site") {
			currentSection = "site"
			continue
		}

		if strings.HasPrefix(line, "@route") {
			parts := strings.Fields(line)
			if len(parts) >= 3 {
				currentRoute = &Route{
					Method: parts[1],
					Path:   parts[2],
				}
				currentSection = "route"
			}
			continue
		}

		// 섹션 종료
		if line == "}" {
			if currentSection == "route" && currentRoute != nil {
				routeKey := fmt.Sprintf("%s:%s", currentRoute.Method, currentRoute.Path)
				site.Routes[routeKey] = currentRoute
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
							currentRoute.Middleware = strings.Split(value, ",")
						}
					}
				}
			}
		}
	}

	if err := scanner.Err(); err != nil {
		return nil, fmt.Errorf("scanner error: %w", err)
	}

	return site, nil
}

// ParseDirectory는 디렉토리 내의 모든 .ruststx 파일을 파싱합니다.
func (p *Parser) ParseDirectory(dir string) ([]*Site, error) {
	var sites []*Site

	err := filepath.Walk(filepath.Join(p.basePath, dir), func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}

		if !info.IsDir() && strings.HasSuffix(info.Name(), ".ruststx") {
			relPath, _ := filepath.Rel(p.basePath, path)
			site, err := p.ParseFile(relPath)
			if err != nil {
				return fmt.Errorf("failed to parse %s: %w", path, err)
			}
			sites = append(sites, site)
		}

		return nil
	})

	if err != nil {
		return nil, err
	}

	return sites, nil
}

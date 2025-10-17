package lib

import (
	"bufio"
	"encoding/json"
	"fmt"
	"os"
	"path/filepath"
	"regexp"
	"strings"
)

// OpenAPIGenerator generates OpenAPI specification from handler comments
type OpenAPIGenerator struct {
	spec *OpenAPISpec
}

// OpenAPISpec represents the OpenAPI 3.0 specification
type OpenAPISpec struct {
	OpenAPI    string                                 `json:"openapi"`
	Info       OpenAPIInfo                            `json:"info"`
	Servers    []OpenAPIServer                        `json:"servers,omitempty"`
	Paths      map[string]map[string]OpenAPIOperation `json:"paths"`
	Components OpenAPIComponents                      `json:"components,omitempty"`
}

// OpenAPIInfo represents API information
type OpenAPIInfo struct {
	Title       string `json:"title"`
	Description string `json:"description,omitempty"`
	Version     string `json:"version"`
}

// OpenAPIServer represents a server
type OpenAPIServer struct {
	URL         string `json:"url"`
	Description string `json:"description,omitempty"`
}

// OpenAPIOperation represents an API operation
type OpenAPIOperation struct {
	Tags        []string                   `json:"tags,omitempty"`
	Summary     string                     `json:"summary,omitempty"`
	Description string                     `json:"description,omitempty"`
	Parameters  []OpenAPIParameter         `json:"parameters,omitempty"`
	RequestBody *OpenAPIRequestBody        `json:"requestBody,omitempty"`
	Responses   map[string]OpenAPIResponse `json:"responses"`
}

// OpenAPIParameter represents a parameter
type OpenAPIParameter struct {
	Name        string                 `json:"name"`
	In          string                 `json:"in"`
	Description string                 `json:"description,omitempty"`
	Required    bool                   `json:"required,omitempty"`
	Schema      map[string]interface{} `json:"schema"`
}

// OpenAPIRequestBody represents a request body
type OpenAPIRequestBody struct {
	Description string                      `json:"description,omitempty"`
	Required    bool                        `json:"required,omitempty"`
	Content     map[string]OpenAPIMediaType `json:"content"`
}

// OpenAPIResponse represents a response
type OpenAPIResponse struct {
	Description string                      `json:"description"`
	Content     map[string]OpenAPIMediaType `json:"content,omitempty"`
}

// OpenAPIMediaType represents a media type
type OpenAPIMediaType struct {
	Schema map[string]interface{} `json:"schema,omitempty"`
}

// OpenAPIComponents represents reusable components
type OpenAPIComponents struct {
	Schemas map[string]interface{} `json:"schemas,omitempty"`
}

// NewOpenAPIGenerator creates a new OpenAPI generator
func NewOpenAPIGenerator(title, version string) *OpenAPIGenerator {
	return &OpenAPIGenerator{
		spec: &OpenAPISpec{
			OpenAPI: "3.0.0",
			Info: OpenAPIInfo{
				Title:   title,
				Version: version,
			},
			Paths: make(map[string]map[string]OpenAPIOperation),
			Components: OpenAPIComponents{
				Schemas: make(map[string]interface{}),
			},
		},
	}
}

// ParseHandlerDirectory parses all Go files in the handler directory
func (g *OpenAPIGenerator) ParseHandlerDirectory(dir string) error {
	return filepath.Walk(dir, func(path string, info os.FileInfo, err error) error {
		if err != nil {
			return err
		}

		if !info.IsDir() && filepath.Ext(path) == ".go" {
			if err := g.parseHandlerFile(path); err != nil {
				return fmt.Errorf("failed to parse %s: %w", path, err)
			}
		}

		return nil
	})
}

// parseHandlerFile parses a single Go handler file
func (g *OpenAPIGenerator) parseHandlerFile(filePath string) error {
	file, err := os.Open(filePath)
	if err != nil {
		return err
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	var operation *OpenAPIOperation
	var method, path string
	var inAPIBlock bool

	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())

		// @api 블록 시작
		if line == "// @api" {
			inAPIBlock = true
			operation = &OpenAPIOperation{
				Responses: make(map[string]OpenAPIResponse),
			}
			method = ""
			path = ""
			continue
		}

		// API 블록이 아니면 건너뛰기
		if !inAPIBlock {
			continue
		}

		// 함수 시작 또는 빈 주석 라인이면 블록 종료
		if strings.HasPrefix(line, "func ") || (strings.HasPrefix(line, "//") && len(strings.TrimPrefix(line, "//")) == 0) {
			if method != "" && path != "" && operation != nil {
				g.addOperation(method, path, operation)
			}
			inAPIBlock = false
			operation = nil
			continue
		}

		// 주석 파싱
		if strings.HasPrefix(line, "//") {
			commentContent := strings.TrimSpace(strings.TrimPrefix(line, "//"))
			g.parseComment(commentContent, operation, &method, &path)
		}
	}

	return scanner.Err()
}

// parseComment parses a single comment line
func (g *OpenAPIGenerator) parseComment(comment string, op *OpenAPIOperation, method, path *string) {
	if op == nil {
		return
	}

	// @method
	if strings.HasPrefix(comment, "@method ") {
		*method = strings.ToLower(strings.TrimSpace(strings.TrimPrefix(comment, "@method ")))
		return
	}

	// @path
	if strings.HasPrefix(comment, "@path ") {
		*path = strings.TrimSpace(strings.TrimPrefix(comment, "@path "))
		return
	}

	// @summary
	if strings.HasPrefix(comment, "@summary ") {
		op.Summary = strings.TrimSpace(strings.TrimPrefix(comment, "@summary "))
		return
	}

	// @description
	if strings.HasPrefix(comment, "@description ") {
		op.Description = strings.TrimSpace(strings.TrimPrefix(comment, "@description "))
		return
	}

	// @tags
	if strings.HasPrefix(comment, "@tags ") {
		tags := strings.TrimSpace(strings.TrimPrefix(comment, "@tags "))
		op.Tags = strings.Split(tags, ",")
		for i := range op.Tags {
			op.Tags[i] = strings.TrimSpace(op.Tags[i])
		}
		return
	}

	// @param
	if strings.HasPrefix(comment, "@param ") {
		param := g.parseParameter(strings.TrimPrefix(comment, "@param "))
		if param != nil {
			op.Parameters = append(op.Parameters, *param)
		}
		return
	}

	// @success
	if strings.HasPrefix(comment, "@success ") {
		g.parseResponse(comment, op, true)
		return
	}

	// @failure
	if strings.HasPrefix(comment, "@failure ") {
		g.parseResponse(comment, op, false)
		return
	}
}

// parseParameter parses a parameter definition
// Format: name in type required "description"
func (g *OpenAPIGenerator) parseParameter(paramStr string) *OpenAPIParameter {
	re := regexp.MustCompile(`(\w+)\s+(query|path|header|body)\s+(\w+)\s+(true|false)\s+"([^"]*)"`)
	matches := re.FindStringSubmatch(paramStr)

	if len(matches) != 6 {
		return nil
	}

	param := &OpenAPIParameter{
		Name:        matches[1],
		In:          matches[2],
		Description: matches[5],
		Required:    matches[4] == "true",
		Schema:      make(map[string]interface{}),
	}

	// 타입 변환
	paramType := matches[3]
	switch paramType {
	case "int", "int32", "int64":
		param.Schema["type"] = "integer"
	case "string":
		param.Schema["type"] = "string"
	case "bool":
		param.Schema["type"] = "boolean"
	case "float", "float32", "float64":
		param.Schema["type"] = "number"
	default:
		param.Schema["$ref"] = "#/components/schemas/" + paramType
	}

	return param
}

// parseResponse parses a response definition
// Format: @success 200 {object} models.BlogPost "Description"
func (g *OpenAPIGenerator) parseResponse(line string, op *OpenAPIOperation, isSuccess bool) {
	var prefix string
	if isSuccess {
		prefix = "@success "
	} else {
		prefix = "@failure "
	}

	content := strings.TrimPrefix(line, prefix)
	re := regexp.MustCompile(`(\d+)\s+\{(object|array)\}\s+(\S+)\s+"([^"]*)"`)
	matches := re.FindStringSubmatch(content)

	if len(matches) != 5 {
		return
	}

	statusCode := matches[1]
	responseType := matches[2]
	schemaName := matches[3]
	description := matches[4]

	response := OpenAPIResponse{
		Description: description,
		Content: map[string]OpenAPIMediaType{
			"application/json": {
				Schema: make(map[string]interface{}),
			},
		},
	}

	if responseType == "array" {
		response.Content["application/json"].Schema["type"] = "array"
		response.Content["application/json"].Schema["items"] = map[string]interface{}{
			"$ref": "#/components/schemas/" + schemaName,
		}
	} else {
		response.Content["application/json"].Schema["$ref"] = "#/components/schemas/" + schemaName
	}

	op.Responses[statusCode] = response
}

// addOperation adds an operation to the spec
func (g *OpenAPIGenerator) addOperation(method, path string, op *OpenAPIOperation) {
	if g.spec.Paths[path] == nil {
		g.spec.Paths[path] = make(map[string]OpenAPIOperation)
	}
	g.spec.Paths[path][method] = *op
}

// SetInfo sets the API information
func (g *OpenAPIGenerator) SetInfo(title, description, version string) {
	g.spec.Info.Title = title
	g.spec.Info.Description = description
	g.spec.Info.Version = version
}

// AddServer adds a server to the spec
func (g *OpenAPIGenerator) AddServer(url, description string) {
	g.spec.Servers = append(g.spec.Servers, OpenAPIServer{
		URL:         url,
		Description: description,
	})
}

// GenerateFromModels generates component schemas from models
func (g *OpenAPIGenerator) GenerateFromModels(modelsDir string) error {
	// 간단한 구현: BlogPost, WikiPage 등의 스키마 추가
	g.spec.Components.Schemas["models.BlogPost"] = map[string]interface{}{
		"type": "object",
		"properties": map[string]interface{}{
			"id":         map[string]string{"type": "integer"},
			"title":      map[string]string{"type": "string"},
			"content":    map[string]string{"type": "string"},
			"slug":       map[string]string{"type": "string"},
			"author_id":  map[string]string{"type": "integer"},
			"tags":       map[string]interface{}{"type": "array", "items": map[string]string{"type": "string"}},
			"published":  map[string]string{"type": "boolean"},
			"created_at": map[string]string{"type": "string", "format": "date-time"},
			"updated_at": map[string]string{"type": "string", "format": "date-time"},
		},
	}

	g.spec.Components.Schemas["models.WikiPage"] = map[string]interface{}{
		"type": "object",
		"properties": map[string]interface{}{
			"id":         map[string]string{"type": "integer"},
			"title":      map[string]string{"type": "string"},
			"content":    map[string]string{"type": "string"},
			"slug":       map[string]string{"type": "string"},
			"author_id":  map[string]string{"type": "integer"},
			"version":    map[string]string{"type": "integer"},
			"created_at": map[string]string{"type": "string", "format": "date-time"},
			"updated_at": map[string]string{"type": "string", "format": "date-time"},
		},
	}

	g.spec.Components.Schemas["handler.ErrorResponse"] = map[string]interface{}{
		"type": "object",
		"properties": map[string]interface{}{
			"error": map[string]string{"type": "string"},
		},
	}

	g.spec.Components.Schemas["handler.SuccessResponse"] = map[string]interface{}{
		"type": "object",
		"properties": map[string]interface{}{
			"status": map[string]string{"type": "string"},
		},
	}

	return nil
}

// WriteToFile writes the OpenAPI spec to a file
func (g *OpenAPIGenerator) WriteToFile(filePath string) error {
	data, err := json.MarshalIndent(g.spec, "", "  ")
	if err != nil {
		return err
	}

	return os.WriteFile(filePath, data, 0644)
}

// GetSpec returns the OpenAPI spec
func (g *OpenAPIGenerator) GetSpec() *OpenAPISpec {
	return g.spec
}

package utils

import (
	"fmt"
	"log"
	"os"
	"path/filepath"

	"engine/lib"
)

// CLI represents the command line interface
type CLI struct {
	baseDir string
}

// NewCLI creates a new CLI instance
func NewCLI(baseDir string) *CLI {
	return &CLI{baseDir: baseDir}
}

// GenerateDocs generates OpenAPI documentation
func (c *CLI) GenerateDocs() error {
	log.Println("Generating OpenAPI documentation...")

	generator := lib.NewOpenAPIGenerator("Anemone API", "1.0.0")
	generator.SetInfo(
		"Anemone Framework API",
		"Auto-generated API documentation for Anemone Framework",
		"1.0.0",
	)
	generator.AddServer("http://localhost:8080", "Development server")

	// Parse handler files
	handlerDir := filepath.Join(c.baseDir, "handler")
	if err := generator.ParseHandlerDirectory(handlerDir); err != nil {
		return fmt.Errorf("failed to parse handlers: %w", err)
	}

	// Generate schemas from models
	modelsDir := filepath.Join(c.baseDir, "models")
	if err := generator.GenerateFromModels(modelsDir); err != nil {
		return fmt.Errorf("failed to generate schemas: %w", err)
	}

	// Write to file
	docsDir := filepath.Join(c.baseDir, "docs")
	if err := os.MkdirAll(docsDir, 0755); err != nil {
		return fmt.Errorf("failed to create docs directory: %w", err)
	}

	outputPath := filepath.Join(docsDir, "openapi.json")
	if err := generator.WriteToFile(outputPath); err != nil {
		return fmt.Errorf("failed to write OpenAPI spec: %w", err)
	}

	log.Printf("OpenAPI documentation generated: %s", outputPath)
	return nil
}

// GenerateTypes generates TypeScript types
func (c *CLI) GenerateTypes(outputDir string) error {
	log.Println("Generating TypeScript types...")

	generator := NewTypeGenerator()

	// Parse model files
	modelsDir := filepath.Join(c.baseDir, "models")
	if err := generator.ParseModelsDirectory(modelsDir); err != nil {
		return fmt.Errorf("failed to parse models: %w", err)
	}

	// Generate TypeScript types
	tsTypes := generator.GenerateTypeScript()

	// Write types file
	typesPath := filepath.Join(outputDir, "types", "index.ts")
	if err := generator.WriteToFile(tsTypes, typesPath); err != nil {
		return fmt.Errorf("failed to write types: %w", err)
	}

	log.Printf("TypeScript types generated: %s", typesPath)

	// Generate API client
	handlerDir := filepath.Join(c.baseDir, "handler")
	apiClient, err := generator.GenerateAPIClient(handlerDir)
	if err != nil {
		return fmt.Errorf("failed to generate API client: %w", err)
	}

	clientPath := filepath.Join(outputDir, "types", "api-client.ts")
	if err := generator.WriteToFile(apiClient, clientPath); err != nil {
		return fmt.Errorf("failed to write API client: %w", err)
	}

	log.Printf("API client generated: %s", clientPath)
	return nil
}

// TypeBuild runs the complete type build process
func (c *CLI) TypeBuild(rendererDir string) error {
	log.Println("Starting type build process...")

	// 1. Generate OpenAPI docs
	if err := c.GenerateDocs(); err != nil {
		return err
	}

	// 2. Generate TypeScript types
	reactDir := filepath.Join(rendererDir, "react")
	if err := c.GenerateTypes(reactDir); err != nil {
		return err
	}

	log.Println("Type build completed successfully!")
	return nil
}

// ValidateRoutes validates .ruststx route files
func (c *CLI) ValidateRoutes(sitesDir string) error {
	log.Println("Validating routes...")

	parser := lib.NewParser(sitesDir)
	if err := parser.ParseDirectory("."); err != nil {
		return fmt.Errorf("failed to parse routes: %w", err)
	}

	if err := parser.Validate(); err != nil {
		return fmt.Errorf("validation failed: %w", err)
	}

	registry := parser.GetRegistry()
	sites := registry.GetAll()

	log.Printf("Validation successful! Found %d site(s)", len(sites))
	for _, site := range sites {
		log.Printf("  - %s: %d route(s)", site.Name, len(site.Routes))
	}

	return nil
}

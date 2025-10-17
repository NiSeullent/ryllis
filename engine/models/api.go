package models

import "time"

// Request represents an incoming API request
type Request struct {
	Route   string
	Payload []byte
}

// Response represents an API response
type Response struct {
	StatusCode int
	Data       []byte
	Error      string
}

// HandlerFunc is the function signature for API handlers
type HandlerFunc func(*Request) (*Response, error)

// APIDoc represents documentation for an API endpoint
// @swagger
type APIDoc struct {
	Method      string                 `json:"method"`
	Path        string                 `json:"path"`
	Summary     string                 `json:"summary"`
	Description string                 `json:"description"`
	Tags        []string               `json:"tags,omitempty"`
	Parameters  []APIParameter         `json:"parameters,omitempty"`
	RequestBody *APIRequestBody        `json:"requestBody,omitempty"`
	Responses   map[string]APIResponse `json:"responses"`
}

// APIParameter represents a parameter in the API
type APIParameter struct {
	Name        string `json:"name"`
	In          string `json:"in"` // path, query, header
	Description string `json:"description,omitempty"`
	Required    bool   `json:"required"`
	Schema      Schema `json:"schema"`
}

// APIRequestBody represents request body documentation
type APIRequestBody struct {
	Description string               `json:"description,omitempty"`
	Required    bool                 `json:"required"`
	Content     map[string]MediaType `json:"content"`
}

// APIResponse represents response documentation
type APIResponse struct {
	Description string               `json:"description"`
	Content     map[string]MediaType `json:"content,omitempty"`
}

// MediaType represents a media type in the API
type MediaType struct {
	Schema Schema `json:"schema"`
}

// Schema represents a JSON schema
type Schema struct {
	Type       string            `json:"type"`
	Properties map[string]Schema `json:"properties,omitempty"`
	Items      *Schema           `json:"items,omitempty"`
	Required   []string          `json:"required,omitempty"`
	Ref        string            `json:"$ref,omitempty"`
}

// BlogPost represents a blog post
// @model
type BlogPost struct {
	ID        int       `json:"id" db:"id"`
	Title     string    `json:"title" db:"title" required:"true"`
	Content   string    `json:"content" db:"content" required:"true"`
	Slug      string    `json:"slug" db:"slug" required:"true"`
	AuthorID  int       `json:"author_id" db:"author_id"`
	Tags      []string  `json:"tags" db:"tags"`
	Published bool      `json:"published" db:"published"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
	UpdatedAt time.Time `json:"updated_at" db:"updated_at"`
}

// WikiPage represents a wiki page
// @model
type WikiPage struct {
	ID        int       `json:"id" db:"id"`
	Title     string    `json:"title" db:"title" required:"true"`
	Content   string    `json:"content" db:"content" required:"true"`
	Slug      string    `json:"slug" db:"slug" required:"true"`
	AuthorID  int       `json:"author_id" db:"author_id"`
	Version   int       `json:"version" db:"version"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
	UpdatedAt time.Time `json:"updated_at" db:"updated_at"`
}

// WikiHistory represents wiki page history
// @model
type WikiHistory struct {
	ID        int       `json:"id" db:"id"`
	WikiID    int       `json:"wiki_id" db:"wiki_id"`
	Version   int       `json:"version" db:"version"`
	Content   string    `json:"content" db:"content"`
	Comment   string    `json:"comment" db:"comment"`
	AuthorID  int       `json:"author_id" db:"author_id"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
}

// User represents a user
// @model
type User struct {
	ID        int       `json:"id" db:"id"`
	Username  string    `json:"username" db:"username" required:"true"`
	Email     string    `json:"email" db:"email" required:"true"`
	Role      string    `json:"role" db:"role"`
	CreatedAt time.Time `json:"created_at" db:"created_at"`
	UpdatedAt time.Time `json:"updated_at" db:"updated_at"`
}

// ListRequest represents a paginated list request
// @model
type ListRequest struct {
	Limit  int `json:"limit" query:"limit"`
	Offset int `json:"offset" query:"offset"`
}

// SearchRequest represents a search request
// @model
type SearchRequest struct {
	Keyword string `json:"keyword" query:"keyword" required:"true"`
}

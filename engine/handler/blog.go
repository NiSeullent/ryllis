package handler

import (
	"encoding/json"
	"fmt"

	"engine/models"
)

// Database interface for blog operations
type BlogDB interface {
	GetAllPosts(limit, offset int) ([]models.BlogPost, error)
	GetPostByID(id int) (*models.BlogPost, error)
	CreatePost(post *models.BlogPost) error
	UpdatePost(post *models.BlogPost) error
	DeletePost(id int) error
	SearchBlogPosts(keyword string) ([]models.BlogPost, error)
}

// BlogHandler handles blog-related API requests
type BlogHandler struct {
	db BlogDB
}

// NewBlogHandler creates a new blog handler
func NewBlogHandler(db BlogDB) *BlogHandler {
	return &BlogHandler{db: db}
}

// List handles GET /api/blog/list
// @api
// @method GET
// @path /api/blog/list
// @summary Get list of blog posts
// @description Returns a paginated list of blog posts
// @tags blog
// @param limit query int false "Number of posts to return (default: 10)"
// @param offset query int false "Number of posts to skip (default: 0)"
// @success 200 {array} models.BlogPost "List of blog posts"
// @failure 503 {object} ErrorResponse "Database not available"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *BlogHandler) List(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params models.ListRequest
	if err := json.Unmarshal(req.Payload, &params); err != nil {
		params.Limit = 10
		params.Offset = 0
	}

	if params.Limit <= 0 {
		params.Limit = 10
	}

	posts, err := h.db.GetAllPosts(params.Limit, params.Offset)
	if err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("database error: %v", err)}, nil
	}

	data, _ := json.Marshal(posts)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// Get handles GET /api/blog/get
// @api
// @method GET
// @path /api/blog/get
// @summary Get a blog post by ID
// @description Returns a single blog post
// @tags blog
// @param id query int true "Blog post ID"
// @success 200 {object} models.BlogPost "Blog post"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 404 {object} ErrorResponse "Post not found"
func (h *BlogHandler) Get(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		ID int `json:"id"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	post, err := h.db.GetPostByID(params.ID)
	if err != nil {
		return &models.Response{StatusCode: 404, Error: "post not found"}, nil
	}

	data, _ := json.Marshal(post)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// Create handles POST /api/blog/create
// @api
// @method POST
// @path /api/blog/create
// @summary Create a new blog post
// @description Creates a new blog post
// @tags blog
// @param body body models.BlogPost true "Blog post data"
// @success 201 {object} models.BlogPost "Created blog post"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *BlogHandler) Create(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var post models.BlogPost
	if err := json.Unmarshal(req.Payload, &post); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := h.db.CreatePost(&post); err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("failed to create post: %v", err)}, nil
	}

	data, _ := json.Marshal(post)
	return &models.Response{StatusCode: 201, Data: data}, nil
}

// Update handles PUT /api/blog/update
// @api
// @method PUT
// @path /api/blog/update
// @summary Update a blog post
// @description Updates an existing blog post
// @tags blog
// @param body body models.BlogPost true "Blog post data"
// @success 200 {object} models.BlogPost "Updated blog post"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *BlogHandler) Update(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var post models.BlogPost
	if err := json.Unmarshal(req.Payload, &post); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := h.db.UpdatePost(&post); err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("failed to update post: %v", err)}, nil
	}

	data, _ := json.Marshal(post)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// Delete handles DELETE /api/blog/delete
// @api
// @method DELETE
// @path /api/blog/delete
// @summary Delete a blog post
// @description Deletes a blog post by ID
// @tags blog
// @param id query int true "Blog post ID"
// @success 200 {object} SuccessResponse "Success"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *BlogHandler) Delete(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		ID int `json:"id"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := h.db.DeletePost(params.ID); err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("failed to delete post: %v", err)}, nil
	}

	result := map[string]string{"status": "success"}
	data, _ := json.Marshal(result)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// Search handles GET /api/blog/search
// @api
// @method GET
// @path /api/blog/search
// @summary Search blog posts
// @description Searches blog posts by keyword
// @tags blog
// @param keyword query string true "Search keyword"
// @success 200 {array} models.BlogPost "Search results"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *BlogHandler) Search(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params models.SearchRequest
	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	posts, err := h.db.SearchBlogPosts(params.Keyword)
	if err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("search failed: %v", err)}, nil
	}

	data, _ := json.Marshal(posts)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// ErrorResponse represents an error response
type ErrorResponse struct {
	Error string `json:"error"`
}

// SuccessResponse represents a success response
type SuccessResponse struct {
	Status string `json:"status"`
}

package handler

import (
	"encoding/json"
	"fmt"

	"engine/models"
)

// Database interface for wiki operations
type WikiDB interface {
	GetAllWikiPages(limit, offset int) ([]models.WikiPage, error)
	GetWikiBySlug(slug string) (*models.WikiPage, error)
	CreateWikiPage(page *models.WikiPage) error
	UpdateWikiPage(page *models.WikiPage, comment string) error
	GetWikiHistory(wikiID int, limit int) ([]models.WikiHistory, error)
	SearchWikiPages(keyword string) ([]models.WikiPage, error)
}

// WikiHandler handles wiki-related API requests
type WikiHandler struct {
	db WikiDB
}

// NewWikiHandler creates a new wiki handler
func NewWikiHandler(db WikiDB) *WikiHandler {
	return &WikiHandler{db: db}
}

// List handles GET /api/wiki/list
// @api
// @method GET
// @path /api/wiki/list
// @summary Get list of wiki pages
// @description Returns a paginated list of wiki pages
// @tags wiki
// @param limit query int false "Number of pages to return (default: 50)"
// @param offset query int false "Number of pages to skip (default: 0)"
// @success 200 {array} models.WikiPage "List of wiki pages"
// @failure 503 {object} ErrorResponse "Database not available"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *WikiHandler) List(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params models.ListRequest
	if err := json.Unmarshal(req.Payload, &params); err != nil {
		params.Limit = 50
		params.Offset = 0
	}

	if params.Limit <= 0 {
		params.Limit = 50
	}

	pages, err := h.db.GetAllWikiPages(params.Limit, params.Offset)
	if err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("database error: %v", err)}, nil
	}

	data, _ := json.Marshal(pages)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// Get handles GET /api/wiki/get
// @api
// @method GET
// @path /api/wiki/get
// @summary Get a wiki page by slug
// @description Returns a single wiki page
// @tags wiki
// @param slug query string true "Wiki page slug"
// @success 200 {object} models.WikiPage "Wiki page"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 404 {object} ErrorResponse "Page not found"
func (h *WikiHandler) Get(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Slug string `json:"slug"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	page, err := h.db.GetWikiBySlug(params.Slug)
	if err != nil {
		return &models.Response{StatusCode: 404, Error: "wiki page not found"}, nil
	}

	data, _ := json.Marshal(page)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// Create handles POST /api/wiki/create
// @api
// @method POST
// @path /api/wiki/create
// @summary Create a new wiki page
// @description Creates a new wiki page
// @tags wiki
// @param body body models.WikiPage true "Wiki page data"
// @success 201 {object} models.WikiPage "Created wiki page"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *WikiHandler) Create(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var page models.WikiPage
	if err := json.Unmarshal(req.Payload, &page); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := h.db.CreateWikiPage(&page); err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("failed to create wiki page: %v", err)}, nil
	}

	data, _ := json.Marshal(page)
	return &models.Response{StatusCode: 201, Data: data}, nil
}

// Update handles PUT /api/wiki/update
// @api
// @method PUT
// @path /api/wiki/update
// @summary Update a wiki page
// @description Updates an existing wiki page
// @tags wiki
// @param body body object true "Wiki page data with comment"
// @success 200 {object} models.WikiPage "Updated wiki page"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *WikiHandler) Update(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		Page    models.WikiPage `json:"page"`
		Comment string          `json:"comment"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if err := h.db.UpdateWikiPage(&params.Page, params.Comment); err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("failed to update wiki page: %v", err)}, nil
	}

	data, _ := json.Marshal(params.Page)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// History handles GET /api/wiki/history
// @api
// @method GET
// @path /api/wiki/history
// @summary Get wiki page history
// @description Returns the edit history of a wiki page
// @tags wiki
// @param wiki_id query int true "Wiki page ID"
// @param limit query int false "Number of history entries to return (default: 20)"
// @success 200 {array} models.WikiHistory "Wiki page history"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *WikiHandler) History(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params struct {
		WikiID int `json:"wiki_id"`
		Limit  int `json:"limit"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	if params.Limit <= 0 {
		params.Limit = 20
	}

	history, err := h.db.GetWikiHistory(params.WikiID, params.Limit)
	if err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("failed to get history: %v", err)}, nil
	}

	data, _ := json.Marshal(history)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

// Search handles GET /api/wiki/search
// @api
// @method GET
// @path /api/wiki/search
// @summary Search wiki pages
// @description Searches wiki pages by keyword
// @tags wiki
// @param keyword query string true "Search keyword"
// @success 200 {array} models.WikiPage "Search results"
// @failure 400 {object} ErrorResponse "Invalid request"
// @failure 500 {object} ErrorResponse "Internal server error"
func (h *WikiHandler) Search(req *models.Request) (*models.Response, error) {
	if h.db == nil {
		return &models.Response{StatusCode: 503, Error: "database not available"}, nil
	}

	var params models.SearchRequest
	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &models.Response{StatusCode: 400, Error: "invalid request"}, nil
	}

	pages, err := h.db.SearchWikiPages(params.Keyword)
	if err != nil {
		return &models.Response{StatusCode: 500, Error: fmt.Sprintf("search failed: %v", err)}, nil
	}

	data, _ := json.Marshal(pages)
	return &models.Response{StatusCode: 200, Data: data}, nil
}

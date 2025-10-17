package main

import (
	"database/sql"
	"encoding/json"
	"fmt"
	"log"
	"time"

	_ "github.com/lib/pq"
)

type Database struct {
	db *sql.DB
}

type BlogPost struct {
	ID          int       `json:"id"`
	Title       string    `json:"title"`
	Content     string    `json:"content"`
	Author      string    `json:"author"`
	Category    string    `json:"category"`
	Tags        []string  `json:"tags"`
	CreatedAt   time.Time `json:"created_at"`
	UpdatedAt   time.Time `json:"updated_at"`
	ViewCount   int       `json:"view_count"`
	IsPublished bool      `json:"is_published"`
}

type WikiPage struct {
	ID              int       `json:"id"`
	Title           string    `json:"title"`
	Slug            string    `json:"slug"`
	Content         string    `json:"content"`
	Editor          string    `json:"editor"`
	Version         int       `json:"version"`
	ParentID        *int      `json:"parent_id"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
	ViewCount       int       `json:"view_count"`
	IsProtected     bool      `json:"is_protected"`
	ProtectionLevel string    `json:"protection_level"` // "protected" | "authenticated" | "open"
	Tags            []string  `json:"tags"`
}

type WikiHistory struct {
	ID        int       `json:"id"`
	WikiID    int       `json:"wiki_id"`
	Version   int       `json:"version"`
	Content   string    `json:"content"`
	Editor    string    `json:"editor"`
	Comment   string    `json:"comment"`
	CreatedAt time.Time `json:"created_at"`
}

type SearchLog struct {
	ID        int       `json:"id"`
	Query     string    `json:"query"`
	UserID    *int      `json:"user_id"`
	IPAddress string    `json:"ip_address"`
	CreatedAt time.Time `json:"created_at"`
}

type PopularSearch struct {
	Query          string    `json:"query"`
	SearchCount    int       `json:"search_count"`
	LastSearchedAt time.Time `json:"last_searched_at"`
}

func NewDatabase(connString string) (*Database, error) {
	db, err := sql.Open("postgres", connString)
	if err != nil {
		return nil, fmt.Errorf("failed to open database: %w", err)
	}

	// 연결 테스트
	if err := db.Ping(); err != nil {
		return nil, fmt.Errorf("failed to ping database: %w", err)
	}

	log.Println("PostgreSQL database connected successfully")

	return &Database{db: db}, nil
}

func (d *Database) Close() error {
	if d.db != nil {
		return d.db.Close()
	}
	return nil
}

// ==================== Blog Methods ====================

func (d *Database) GetAllPosts(limit, offset int) ([]BlogPost, error) {
	query := `
		SELECT id, title, content, author, category, tags, 
		       created_at, updated_at, view_count, is_published
		FROM blog_posts
		WHERE is_published = true
		ORDER BY created_at DESC
		LIMIT $1 OFFSET $2
	`

	rows, err := d.db.Query(query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []BlogPost
	for rows.Next() {
		var post BlogPost
		var tagsJSON string

		err := rows.Scan(
			&post.ID, &post.Title, &post.Content, &post.Author,
			&post.Category, &tagsJSON, &post.CreatedAt, &post.UpdatedAt,
			&post.ViewCount, &post.IsPublished,
		)
		if err != nil {
			return nil, err
		}

		// Parse tags JSON
		if tagsJSON != "" {
			json.Unmarshal([]byte(tagsJSON), &post.Tags)
		}

		posts = append(posts, post)
	}

	return posts, nil
}

func (d *Database) GetPostByID(id int) (*BlogPost, error) {
	query := `
		SELECT id, title, content, author, category, tags,
		       created_at, updated_at, view_count, is_published
		FROM blog_posts
		WHERE id = $1
	`

	var post BlogPost
	var tagsJSON string

	err := d.db.QueryRow(query, id).Scan(
		&post.ID, &post.Title, &post.Content, &post.Author,
		&post.Category, &tagsJSON, &post.CreatedAt, &post.UpdatedAt,
		&post.ViewCount, &post.IsPublished,
	)

	if err != nil {
		return nil, err
	}

	if tagsJSON != "" {
		json.Unmarshal([]byte(tagsJSON), &post.Tags)
	}

	// 조회수 증가
	d.db.Exec("UPDATE blog_posts SET view_count = view_count + 1 WHERE id = $1", id)

	return &post, nil
}

func (d *Database) CreatePost(post *BlogPost) error {
	tagsJSON, _ := json.Marshal(post.Tags)

	query := `
		INSERT INTO blog_posts (title, content, author, category, tags, is_published)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, created_at, updated_at
	`

	return d.db.QueryRow(
		query,
		post.Title, post.Content, post.Author, post.Category,
		tagsJSON, post.IsPublished,
	).Scan(&post.ID, &post.CreatedAt, &post.UpdatedAt)
}

func (d *Database) UpdatePost(post *BlogPost) error {
	tagsJSON, _ := json.Marshal(post.Tags)

	query := `
		UPDATE blog_posts
		SET title = $1, content = $2, category = $3, tags = $4,
		    is_published = $5, updated_at = NOW()
		WHERE id = $6
		RETURNING updated_at
	`

	return d.db.QueryRow(
		query,
		post.Title, post.Content, post.Category, tagsJSON,
		post.IsPublished, post.ID,
	).Scan(&post.UpdatedAt)
}

func (d *Database) DeletePost(id int) error {
	query := "DELETE FROM blog_posts WHERE id = $1"
	_, err := d.db.Exec(query, id)
	return err
}

// ==================== Wiki Methods ====================

func (d *Database) GetAllWikiPages(limit, offset int) ([]WikiPage, error) {
	query := `
		SELECT id, title, slug, content, editor, version, parent_id,
		       created_at, updated_at, view_count, is_protected, 
		       COALESCE(protection_level, 'authenticated') as protection_level, tags
		FROM wiki_pages
		ORDER BY updated_at DESC
		LIMIT $1 OFFSET $2
	`

	rows, err := d.db.Query(query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var pages []WikiPage
	for rows.Next() {
		var page WikiPage
		var tagsJSON string

		err := rows.Scan(
			&page.ID, &page.Title, &page.Slug, &page.Content,
			&page.Editor, &page.Version, &page.ParentID,
			&page.CreatedAt, &page.UpdatedAt, &page.ViewCount,
			&page.IsProtected, &page.ProtectionLevel, &tagsJSON,
		)
		if err != nil {
			return nil, err
		}

		if tagsJSON != "" {
			json.Unmarshal([]byte(tagsJSON), &page.Tags)
		}

		pages = append(pages, page)
	}

	return pages, nil
}

func (d *Database) GetWikiBySlug(slug string) (*WikiPage, error) {
	query := `
		SELECT id, title, slug, content, editor, version, parent_id,
		       created_at, updated_at, view_count, is_protected,
		       COALESCE(protection_level, 'authenticated') as protection_level, tags
		FROM wiki_pages
		WHERE slug = $1
	`

	var page WikiPage
	var tagsJSON string

	err := d.db.QueryRow(query, slug).Scan(
		&page.ID, &page.Title, &page.Slug, &page.Content,
		&page.Editor, &page.Version, &page.ParentID,
		&page.CreatedAt, &page.UpdatedAt, &page.ViewCount,
		&page.IsProtected, &page.ProtectionLevel, &tagsJSON,
	)

	if err != nil {
		return nil, err
	}

	if tagsJSON != "" {
		json.Unmarshal([]byte(tagsJSON), &page.Tags)
	}

	// 조회수 증가
	d.db.Exec("UPDATE wiki_pages SET view_count = view_count + 1 WHERE id = $1", page.ID)

	return &page, nil
}

func (d *Database) CreateWikiPage(page *WikiPage) error {
	tagsJSON, _ := json.Marshal(page.Tags)

	// protection_level 기본값 설정
	if page.ProtectionLevel == "" {
		page.ProtectionLevel = "authenticated"
	}

	query := `
		INSERT INTO wiki_pages (title, slug, content, editor, version, parent_id, tags, is_protected, protection_level)
		VALUES ($1, $2, $3, $4, 1, $5, $6, $7, $8)
		RETURNING id, created_at, updated_at
	`

	return d.db.QueryRow(
		query,
		page.Title, page.Slug, page.Content, page.Editor,
		page.ParentID, tagsJSON, page.IsProtected, page.ProtectionLevel,
	).Scan(&page.ID, &page.CreatedAt, &page.UpdatedAt)
}

func (d *Database) UpdateWikiPage(page *WikiPage, comment string) error {
	tx, err := d.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// 이전 버전을 히스토리에 저장
	historyQuery := `
		INSERT INTO wiki_history (wiki_id, version, content, editor, comment)
		SELECT id, version, content, editor, $1
		FROM wiki_pages
		WHERE id = $2
	`
	_, err = tx.Exec(historyQuery, comment, page.ID)
	if err != nil {
		return err
	}

	// 위키 페이지 업데이트
	tagsJSON, _ := json.Marshal(page.Tags)

	// protection_level 기본값 설정
	if page.ProtectionLevel == "" {
		page.ProtectionLevel = "authenticated"
	}

	updateQuery := `
		UPDATE wiki_pages
		SET title = $1, content = $2, editor = $3, version = version + 1,
		    tags = $4, is_protected = $5, protection_level = $6, updated_at = NOW()
		WHERE id = $7
		RETURNING version, updated_at
	`

	err = tx.QueryRow(
		updateQuery,
		page.Title, page.Content, page.Editor, tagsJSON,
		page.IsProtected, page.ProtectionLevel, page.ID,
	).Scan(&page.Version, &page.UpdatedAt)

	if err != nil {
		return err
	}

	return tx.Commit()
}

func (d *Database) GetWikiHistory(wikiID int, limit int) ([]WikiHistory, error) {
	query := `
		SELECT id, wiki_id, version, content, editor, comment, created_at
		FROM wiki_history
		WHERE wiki_id = $1
		ORDER BY version DESC
		LIMIT $2
	`

	rows, err := d.db.Query(query, wikiID, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var history []WikiHistory
	for rows.Next() {
		var h WikiHistory
		err := rows.Scan(
			&h.ID, &h.WikiID, &h.Version, &h.Content,
			&h.Editor, &h.Comment, &h.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		history = append(history, h)
	}

	return history, nil
}

func (d *Database) SearchWikiPages(keyword string) ([]WikiPage, error) {
	query := `
		SELECT id, title, slug, content, editor, version, parent_id,
		       created_at, updated_at, view_count, is_protected,
		       COALESCE(protection_level, 'authenticated') as protection_level, tags
		FROM wiki_pages
		WHERE title ILIKE $1 OR content ILIKE $1
		ORDER BY updated_at DESC
		LIMIT 50
	`

	searchTerm := "%" + keyword + "%"
	rows, err := d.db.Query(query, searchTerm)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var pages []WikiPage
	for rows.Next() {
		var page WikiPage
		var tagsJSON string

		err := rows.Scan(
			&page.ID, &page.Title, &page.Slug, &page.Content,
			&page.Editor, &page.Version, &page.ParentID,
			&page.CreatedAt, &page.UpdatedAt, &page.ViewCount,
			&page.IsProtected, &page.ProtectionLevel, &tagsJSON,
		)
		if err != nil {
			return nil, err
		}

		if tagsJSON != "" {
			json.Unmarshal([]byte(tagsJSON), &page.Tags)
		}

		pages = append(pages, page)
	}

	return pages, nil
}

// ==================== Search Log Methods ====================

func (d *Database) LogSearch(query string, userID *int, ipAddress string) error {
	insertQuery := `
		INSERT INTO search_logs (query, user_id, ip_address)
		VALUES ($1, $2, $3)
	`
	_, err := d.db.Exec(insertQuery, query, userID, ipAddress)
	return err
}

func (d *Database) GetPopularSearches(limit int) ([]PopularSearch, error) {
	if limit <= 0 {
		limit = 10
	}

	query := `
		SELECT 
			query,
			COUNT(*) as search_count,
			MAX(created_at) as last_searched_at
		FROM search_logs
		WHERE created_at >= NOW() - INTERVAL '7 days'
		GROUP BY query
		HAVING COUNT(*) >= 10
		ORDER BY search_count DESC, last_searched_at DESC
		LIMIT $1
	`

	rows, err := d.db.Query(query, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var searches []PopularSearch
	for rows.Next() {
		var search PopularSearch
		err := rows.Scan(&search.Query, &search.SearchCount, &search.LastSearchedAt)
		if err != nil {
			return nil, err
		}
		searches = append(searches, search)
	}

	return searches, nil
}

func (d *Database) SearchBlogPosts(keyword string) ([]BlogPost, error) {
	query := `
		SELECT id, title, content, author, category, tags,
		       created_at, updated_at, view_count, is_published,
		       COALESCE(protection_level, 'authenticated') as protection_level
		FROM blog_posts
		WHERE (title ILIKE $1 OR content ILIKE $1) AND is_published = true
		ORDER BY created_at DESC
		LIMIT 50
	`

	searchTerm := "%" + keyword + "%"
	rows, err := d.db.Query(query, searchTerm)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var posts []BlogPost
	for rows.Next() {
		var post BlogPost
		var tagsJSON string

		err := rows.Scan(
			&post.ID, &post.Title, &post.Content, &post.Author,
			&post.Category, &tagsJSON, &post.CreatedAt, &post.UpdatedAt,
			&post.ViewCount, &post.IsPublished,
		)
		if err != nil {
			return nil, err
		}

		if tagsJSON != "" {
			json.Unmarshal([]byte(tagsJSON), &post.Tags)
		}

		posts = append(posts, post)
	}

	return posts, nil
}

package main

import (
	"database/sql"
	"fmt"
	"log"
	"time"

	"golang.org/x/crypto/bcrypt"
)

// ==================== Auth Structures ====================

type User struct {
	ID           int        `json:"id"`
	Username     string     `json:"username"`
	Email        string     `json:"email"`
	PasswordHash string     `json:"-"` // 외부로 노출하지 않음
	Nickname     string     `json:"nickname"`
	Bio          string     `json:"bio"`
	Role         string     `json:"role"` // user, moderator, admin
	IsBlocked    bool       `json:"is_blocked"`
	BlockReason  string     `json:"block_reason"`
	BlockUntil   *time.Time `json:"block_until"`
	WarningCount int        `json:"warning_count"`
	EditCount    int        `json:"edit_count"`
	CreatedAt    time.Time  `json:"created_at"`
	UpdatedAt    time.Time  `json:"updated_at"`
	LastLogin    time.Time  `json:"last_login"`
}

type UserSession struct {
	ID        int       `json:"id"`
	UserID    int       `json:"user_id"`
	Token     string    `json:"token"`
	IPAddress string    `json:"ip_address"`
	UserAgent string    `json:"user_agent"`
	ExpiresAt time.Time `json:"expires_at"`
	CreatedAt time.Time `json:"created_at"`
}

type UserWarning struct {
	ID        int       `json:"id"`
	UserID    int       `json:"user_id"`
	IssuedBy  *int      `json:"issued_by"`
	Reason    string    `json:"reason"`
	CreatedAt time.Time `json:"created_at"`
}

type UserBlock struct {
	ID         int        `json:"id"`
	UserID     int        `json:"user_id"`
	BlockedBy  *int       `json:"blocked_by"`
	BlockType  string     `json:"block_type"` // temporary, permanent
	Reason     string     `json:"reason"`
	BlockUntil *time.Time `json:"block_until"`
	CreatedAt  time.Time  `json:"created_at"`
}

type ACLRule struct {
	ID              int       `json:"id"`
	ResourceType    string    `json:"resource_type"`    // wiki, blog, comment, *
	ResourcePattern string    `json:"resource_pattern"` // /wiki/*, /blog/admin/*, *
	Action          string    `json:"action"`           // read, edit, delete, create, *
	Role            string    `json:"role"`             // user, moderator, admin, or empty
	Username        string    `json:"username"`         // specific user, or empty
	Allow           bool      `json:"allow"`            // true: allow, false: deny
	Priority        int       `json:"priority"`         // higher = applied first
	CreatedAt       time.Time `json:"created_at"`
	CreatedBy       *int      `json:"created_by"`
}

// ==================== Authentication Methods ====================

func (d *Database) CreateUser(user *User, password string) error {
	// 비밀번호 해싱 (cost 12)
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), 12)
	if err != nil {
		return fmt.Errorf("failed to hash password: %w", err)
	}

	query := `
		INSERT INTO users (username, email, password_hash, nickname, bio, role)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, created_at, updated_at, last_login
	`

	return d.db.QueryRow(
		query,
		user.Username, user.Email, string(hashedPassword),
		user.Nickname, user.Bio, user.Role,
	).Scan(&user.ID, &user.CreatedAt, &user.UpdatedAt, &user.LastLogin)
}

func (d *Database) GetUserByUsername(username string) (*User, error) {
	query := `
		SELECT id, username, email, password_hash, nickname, bio, role,
		       is_blocked, block_reason, block_until, warning_count, edit_count,
		       created_at, updated_at, last_login
		FROM users
		WHERE username = $1
	`

	var user User
	var blockReason sql.NullString
	var blockUntil sql.NullTime

	err := d.db.QueryRow(query, username).Scan(
		&user.ID, &user.Username, &user.Email, &user.PasswordHash,
		&user.Nickname, &user.Bio, &user.Role,
		&user.IsBlocked, &blockReason, &blockUntil,
		&user.WarningCount, &user.EditCount,
		&user.CreatedAt, &user.UpdatedAt, &user.LastLogin,
	)

	if err != nil {
		return nil, err
	}

	// NULL 값 처리
	if blockReason.Valid {
		user.BlockReason = blockReason.String
	}
	if blockUntil.Valid {
		user.BlockUntil = &blockUntil.Time
	}

	return &user, nil
}

func (d *Database) GetUserByID(id int) (*User, error) {
	query := `
		SELECT id, username, email, password_hash, nickname, bio, role,
		       is_blocked, block_reason, block_until, warning_count, edit_count,
		       created_at, updated_at, last_login
		FROM users
		WHERE id = $1
	`

	var user User
	var blockReason sql.NullString
	var blockUntil sql.NullTime

	err := d.db.QueryRow(query, id).Scan(
		&user.ID, &user.Username, &user.Email, &user.PasswordHash,
		&user.Nickname, &user.Bio, &user.Role,
		&user.IsBlocked, &blockReason, &blockUntil,
		&user.WarningCount, &user.EditCount,
		&user.CreatedAt, &user.UpdatedAt, &user.LastLogin,
	)

	if err != nil {
		return nil, err
	}

	// NULL 값 처리
	if blockReason.Valid {
		user.BlockReason = blockReason.String
	}
	if blockUntil.Valid {
		user.BlockUntil = &blockUntil.Time
	}

	return &user, nil
}

func (d *Database) AuthenticateUser(username, password string) (*User, error) {
	user, err := d.GetUserByUsername(username)
	if err != nil {
		log.Printf("GetUserByUsername failed: %v", err)
		return nil, fmt.Errorf("user not found")
	}

	log.Printf("User found: %s (hash length: %d)", username, len(user.PasswordHash))

	// 비밀번호 검증
	err = bcrypt.CompareHashAndPassword([]byte(user.PasswordHash), []byte(password))
	if err != nil {
		log.Printf("Password comparison failed: %v", err)
		return nil, fmt.Errorf("invalid password")
	}

	// 차단 여부 확인
	if user.IsBlocked {
		if user.BlockUntil != nil && time.Now().After(*user.BlockUntil) {
			// 일시 차단 만료 - 차단 해제
			d.db.Exec(`
				UPDATE users 
				SET is_blocked = false, block_reason = NULL, block_until = NULL 
				WHERE id = $1
			`, user.ID)
			user.IsBlocked = false
		} else {
			return nil, fmt.Errorf("user is blocked: %s", user.BlockReason)
		}
	}

	// 마지막 로그인 시간 업데이트
	d.db.Exec("UPDATE users SET last_login = NOW() WHERE id = $1", user.ID)

	return user, nil
}

func (d *Database) UpdateUserProfile(userID int, nickname, email, bio string) error {
	query := `
		UPDATE users
		SET nickname = $1, email = $2, bio = $3, updated_at = NOW()
		WHERE id = $4
	`

	_, err := d.db.Exec(query, nickname, email, bio, userID)
	return err
}

func (d *Database) ChangePassword(userID int, oldPassword, newPassword string) error {
	// 현재 비밀번호 확인
	var currentHash string
	err := d.db.QueryRow("SELECT password_hash FROM users WHERE id = $1", userID).Scan(&currentHash)
	if err != nil {
		return err
	}

	err = bcrypt.CompareHashAndPassword([]byte(currentHash), []byte(oldPassword))
	if err != nil {
		return fmt.Errorf("incorrect old password")
	}

	// 새 비밀번호 해싱 (cost 12)
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(newPassword), 12)
	if err != nil {
		return err
	}

	// 비밀번호 업데이트
	query := "UPDATE users SET password_hash = $1, updated_at = NOW() WHERE id = $2"
	_, err = d.db.Exec(query, string(hashedPassword), userID)
	return err
}

// ==================== Session Management ====================

func (d *Database) CreateSession(session *UserSession) error {
	query := `
		INSERT INTO user_sessions (user_id, token, ip_address, user_agent, expires_at)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, created_at
	`

	return d.db.QueryRow(
		query,
		session.UserID, session.Token, session.IPAddress,
		session.UserAgent, session.ExpiresAt,
	).Scan(&session.ID, &session.CreatedAt)
}

func (d *Database) GetSessionByToken(token string) (*UserSession, error) {
	query := `
		SELECT id, user_id, token, ip_address, user_agent, expires_at, created_at
		FROM user_sessions
		WHERE token = $1 AND expires_at > NOW()
	`

	var session UserSession
	err := d.db.QueryRow(query, token).Scan(
		&session.ID, &session.UserID, &session.Token,
		&session.IPAddress, &session.UserAgent,
		&session.ExpiresAt, &session.CreatedAt,
	)

	if err != nil {
		return nil, err
	}

	return &session, nil
}

func (d *Database) DeleteSession(token string) error {
	query := "DELETE FROM user_sessions WHERE token = $1"
	_, err := d.db.Exec(query, token)
	return err
}

func (d *Database) CleanupExpiredSessions() error {
	query := "DELETE FROM user_sessions WHERE expires_at < NOW()"
	_, err := d.db.Exec(query)
	return err
}

// ==================== Admin Functions ====================

func (d *Database) GetAllUsers(limit, offset int) ([]User, error) {
	query := `
		SELECT id, username, email, nickname, bio, role,
		       is_blocked, block_reason, block_until, warning_count, edit_count,
		       created_at, updated_at, last_login
		FROM users
		ORDER BY created_at DESC
		LIMIT $1 OFFSET $2
	`

	rows, err := d.db.Query(query, limit, offset)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []User
	for rows.Next() {
		var user User
		var blockReason sql.NullString
		var blockUntil sql.NullTime

		err := rows.Scan(
			&user.ID, &user.Username, &user.Email, &user.Nickname, &user.Bio, &user.Role,
			&user.IsBlocked, &blockReason, &blockUntil,
			&user.WarningCount, &user.EditCount,
			&user.CreatedAt, &user.UpdatedAt, &user.LastLogin,
		)
		if err != nil {
			return nil, err
		}

		// NULL 값 처리
		if blockReason.Valid {
			user.BlockReason = blockReason.String
		}
		if blockUntil.Valid {
			user.BlockUntil = &blockUntil.Time
		}

		users = append(users, user)
	}

	return users, nil
}

func (d *Database) BlockUser(userID int, blockedBy int, blockType, reason string, blockUntil *time.Time) error {
	tx, err := d.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// users 테이블 업데이트
	updateQuery := `
		UPDATE users
		SET is_blocked = true, block_reason = $1, block_until = $2, updated_at = NOW()
		WHERE id = $3
	`
	_, err = tx.Exec(updateQuery, reason, blockUntil, userID)
	if err != nil {
		return err
	}

	// user_blocks 테이블에 기록
	insertQuery := `
		INSERT INTO user_blocks (user_id, blocked_by, block_type, reason, block_until)
		VALUES ($1, $2, $3, $4, $5)
	`
	_, err = tx.Exec(insertQuery, userID, blockedBy, blockType, reason, blockUntil)
	if err != nil {
		return err
	}

	return tx.Commit()
}

func (d *Database) UnblockUser(userID int) error {
	query := `
		UPDATE users
		SET is_blocked = false, block_reason = NULL, block_until = NULL, updated_at = NOW()
		WHERE id = $1
	`

	_, err := d.db.Exec(query, userID)
	return err
}

func (d *Database) AddWarning(userID int, issuedBy int, reason string) error {
	tx, err := d.db.Begin()
	if err != nil {
		return err
	}
	defer tx.Rollback()

	// user_warnings 테이블에 경고 추가
	insertQuery := `
		INSERT INTO user_warnings (user_id, issued_by, reason)
		VALUES ($1, $2, $3)
	`
	_, err = tx.Exec(insertQuery, userID, issuedBy, reason)
	if err != nil {
		return err
	}

	// users 테이블의 warning_count 증가
	updateQuery := `
		UPDATE users
		SET warning_count = warning_count + 1, updated_at = NOW()
		WHERE id = $1
	`
	_, err = tx.Exec(updateQuery, userID)
	if err != nil {
		return err
	}

	return tx.Commit()
}

func (d *Database) UpdateUserRole(userID int, role string) error {
	query := `
		UPDATE users
		SET role = $1, updated_at = NOW()
		WHERE id = $2
	`

	_, err := d.db.Exec(query, role, userID)
	return err
}

func (d *Database) GetUserWarnings(userID int) ([]UserWarning, error) {
	query := `
		SELECT id, user_id, issued_by, reason, created_at
		FROM user_warnings
		WHERE user_id = $1
		ORDER BY created_at DESC
	`

	rows, err := d.db.Query(query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var warnings []UserWarning
	for rows.Next() {
		var warning UserWarning
		err := rows.Scan(
			&warning.ID, &warning.UserID, &warning.IssuedBy,
			&warning.Reason, &warning.CreatedAt,
		)
		if err != nil {
			return nil, err
		}
		warnings = append(warnings, warning)
	}

	return warnings, nil
}

func (d *Database) GetBlockedUsers() ([]User, error) {
	query := `
		SELECT id, username, email, nickname, bio, role,
		       is_blocked, block_reason, block_until, warning_count, edit_count,
		       created_at, updated_at, last_login
		FROM users
		WHERE is_blocked = true
		ORDER BY updated_at DESC
	`

	rows, err := d.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []User
	for rows.Next() {
		var user User
		var blockReason sql.NullString
		var blockUntil sql.NullTime

		err := rows.Scan(
			&user.ID, &user.Username, &user.Email, &user.Nickname, &user.Bio, &user.Role,
			&user.IsBlocked, &blockReason, &blockUntil,
			&user.WarningCount, &user.EditCount,
			&user.CreatedAt, &user.UpdatedAt, &user.LastLogin,
		)
		if err != nil {
			return nil, err
		}

		// NULL 값 처리
		if blockReason.Valid {
			user.BlockReason = blockReason.String
		}
		if blockUntil.Valid {
			user.BlockUntil = &blockUntil.Time
		}

		users = append(users, user)
	}

	return users, nil
}

// ==================== ACL Management ====================

func (d *Database) GetACLRules() ([]ACLRule, error) {
	query := `
		SELECT id, resource_type, resource_pattern, action, role, username,
		       allow, priority, created_at, created_by
		FROM acl_rules
		ORDER BY priority DESC, created_at ASC
	`

	rows, err := d.db.Query(query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var rules []ACLRule
	for rows.Next() {
		var rule ACLRule
		var role, username sql.NullString
		var createdBy sql.NullInt64

		err := rows.Scan(
			&rule.ID, &rule.ResourceType, &rule.ResourcePattern,
			&rule.Action, &role, &username,
			&rule.Allow, &rule.Priority, &rule.CreatedAt, &createdBy,
		)
		if err != nil {
			return nil, err
		}

		if role.Valid {
			rule.Role = role.String
		}
		if username.Valid {
			rule.Username = username.String
		}
		if createdBy.Valid {
			val := int(createdBy.Int64)
			rule.CreatedBy = &val
		}

		rules = append(rules, rule)
	}

	return rules, nil
}

func (d *Database) AddACLRule(rule *ACLRule) error {
	query := `
		INSERT INTO acl_rules (resource_type, resource_pattern, action, role, username, allow, priority, created_by)
		VALUES ($1, $2, $3, NULLIF($4, ''), NULLIF($5, ''), $6, $7, $8)
		RETURNING id, created_at
	`

	return d.db.QueryRow(
		query,
		rule.ResourceType, rule.ResourcePattern, rule.Action,
		rule.Role, rule.Username, rule.Allow, rule.Priority, rule.CreatedBy,
	).Scan(&rule.ID, &rule.CreatedAt)
}

func (d *Database) DeleteACLRule(ruleID int) error {
	query := "DELETE FROM acl_rules WHERE id = $1"
	_, err := d.db.Exec(query, ruleID)
	return err
}

func (d *Database) CheckPermission(username, role, resourceType, resourcePath, action string) (bool, error) {
	// 1. 기본 권한 체크 (하드코딩)
	basicAllowed, _ := CheckBasicPermission(username, role, action)
	
	// ACL 규칙 조회
	query := `
		SELECT allow, priority
		FROM acl_rules
		WHERE (resource_type = $1 OR resource_type = '*')
		  AND ($2 LIKE resource_pattern OR resource_pattern = '*')
		  AND (action = $3 OR action = '*')
		  AND (role = $4 OR username = $5 OR (role IS NULL AND username IS NULL))
		ORDER BY priority DESC, id ASC
		LIMIT 1
	`

	var allow bool
	var priority int

	err := d.db.QueryRow(query, resourceType, resourcePath, action, role, username).Scan(&allow, &priority)
	if err == sql.ErrNoRows {
		// ACL 규칙이 없으면 기본 권한 사용
		return basicAllowed, nil
	}
	if err != nil {
		return false, err
	}

	// ACL 규칙이 있으면 ACL 우선 (명시적 deny도 존중)
	return allow, nil
}

// 기여 횟수 증가
func (d *Database) IncrementEditCount(userID int) error {
	query := "UPDATE users SET edit_count = edit_count + 1 WHERE id = $1"
	_, err := d.db.Exec(query, userID)
	return err
}

// 사용자 검색
func (d *Database) SearchUsers(keyword string) ([]User, error) {
	query := `
		SELECT id, username, email, nickname, bio, role,
		       is_blocked, block_reason, block_until, warning_count, edit_count,
		       created_at, updated_at, last_login
		FROM users
		WHERE username ILIKE $1 OR nickname ILIKE $1 OR email ILIKE $1
		ORDER BY username
		LIMIT 50
	`

	searchTerm := "%" + keyword + "%"
	rows, err := d.db.Query(query, searchTerm)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var users []User
	for rows.Next() {
		var user User
		var blockReason sql.NullString
		var blockUntil sql.NullTime

		err := rows.Scan(
			&user.ID, &user.Username, &user.Email, &user.Nickname, &user.Bio, &user.Role,
			&user.IsBlocked, &blockReason, &blockUntil,
			&user.WarningCount, &user.EditCount,
			&user.CreatedAt, &user.UpdatedAt, &user.LastLogin,
		)
		if err != nil {
			return nil, err
		}

		// NULL 값 처리
		if blockReason.Valid {
			user.BlockReason = blockReason.String
		}
		if blockUntil.Valid {
			user.BlockUntil = &blockUntil.Time
		}

		users = append(users, user)
	}

	return users, nil
}

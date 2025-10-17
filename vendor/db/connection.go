package db

import (
	"context"
	"database/sql"
	"fmt"
	"time"
)

// Connection은 데이터베이스 연결을 관리합니다.
type Connection struct {
	db     *sql.DB
	driver string
	dsn    string
}

// Config는 데이터베이스 설정 구조체입니다.
type Config struct {
	Driver          string
	DSN             string
	MaxOpenConns    int
	MaxIdleConns    int
	ConnMaxLifetime time.Duration
}

// NewConnection은 새로운 데이터베이스 연결을 생성합니다.
func NewConnection(config *Config) (*Connection, error) {
	db, err := sql.Open(config.Driver, config.DSN)
	if err != nil {
		return nil, fmt.Errorf("failed to open database: %w", err)
	}

	// 연결 풀 설정
	db.SetMaxOpenConns(config.MaxOpenConns)
	db.SetMaxIdleConns(config.MaxIdleConns)
	db.SetConnMaxLifetime(config.ConnMaxLifetime)

	// 연결 확인
	ctx, cancel := context.WithTimeout(context.Background(), 5*time.Second)
	defer cancel()

	if err := db.PingContext(ctx); err != nil {
		return nil, fmt.Errorf("failed to ping database: %w", err)
	}

	return &Connection{
		db:     db,
		driver: config.Driver,
		dsn:    config.DSN,
	}, nil
}

// Query는 쿼리를 실행하고 결과를 반환합니다.
func (c *Connection) Query(ctx context.Context, query string, args ...interface{}) (*sql.Rows, error) {
	return c.db.QueryContext(ctx, query, args...)
}

// QueryRow는 단일 행을 조회합니다.
func (c *Connection) QueryRow(ctx context.Context, query string, args ...interface{}) *sql.Row {
	return c.db.QueryRowContext(ctx, query, args...)
}

// Exec는 쿼리를 실행합니다 (INSERT, UPDATE, DELETE).
func (c *Connection) Exec(ctx context.Context, query string, args ...interface{}) (sql.Result, error) {
	return c.db.ExecContext(ctx, query, args...)
}

// Begin은 트랜잭션을 시작합니다.
func (c *Connection) Begin(ctx context.Context) (*sql.Tx, error) {
	return c.db.BeginTx(ctx, nil)
}

// Close는 데이터베이스 연결을 종료합니다.
func (c *Connection) Close() error {
	return c.db.Close()
}


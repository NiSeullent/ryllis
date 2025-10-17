package main

import (
	"encoding/json"
	"fmt"
	"log"
	"time"
)

// ==================== Auth Handlers ====================

func (e *Engine) handleLogin(req *Request) (*Response, error) {
	var params struct {
		Username string `json:"username"`
		Password string `json:"password"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	// 사용자 인증
	log.Printf("Login attempt for user: %s", params.Username)
	user, err := e.db.AuthenticateUser(params.Username, params.Password)
	if err != nil {
		log.Printf("Authentication failed for %s: %v", params.Username, err)
		return &Response{
			StatusCode: 401,
			Error:      "invalid username or password",
		}, nil
	}
	log.Printf("Login successful for user: %s", params.Username)

	// JWT 토큰 생성
	token, err := GenerateJWT(user)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      "failed to generate token",
		}, nil
	}

	// 세션 생성
	session := &UserSession{
		UserID:    user.ID,
		Token:     token,
		ExpiresAt: time.Now().Add(7 * 24 * time.Hour),
	}

	if err := e.db.CreateSession(session); err != nil {
		log.Printf("Warning: Failed to create session: %v", err)
	}

	result := map[string]interface{}{
		"user":  user,
		"token": token,
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleRegister(req *Request) (*Response, error) {
	var params struct {
		Username string `json:"username"`
		Email    string `json:"email"`
		Password string `json:"password"`
		Nickname string `json:"nickname"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	// 입력 검증
	if params.Username == "" || params.Email == "" || params.Password == "" {
		return &Response{
			StatusCode: 400,
			Error:      "username, email, and password are required",
		}, nil
	}

	if len(params.Password) < 8 {
		return &Response{
			StatusCode: 400,
			Error:      "password must be at least 8 characters",
		}, nil
	}

	// 사용자 생성
	user := &User{
		Username: params.Username,
		Email:    params.Email,
		Nickname: params.Nickname,
		Role:     "user",
	}

	if err := e.db.CreateUser(user, params.Password); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to create user: %v", err),
		}, nil
	}

	result := map[string]interface{}{
		"message": "user created successfully",
		"user_id": user.ID,
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleLogout(req *Request) (*Response, error) {
	var params struct {
		Token string `json:"token"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	// 세션 삭제
	if err := e.db.DeleteSession(params.Token); err != nil {
		log.Printf("Warning: Failed to delete session: %v", err)
	}

	result := map[string]interface{}{
		"message": "logged out successfully",
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleValidateToken(req *Request) (*Response, error) {
	// Payload에서 토큰 추출 (또는 파라미터 없이 처리 가능)
	var params struct {
		Token string `json:"token"`
	}

	// Payload가 있으면 파싱, 없으면 빈 구조체 사용
	if len(req.Payload) > 0 {
		if err := json.Unmarshal(req.Payload, &params); err != nil {
			// 파싱 실패해도 계속 진행 (토큰이 없을 수도 있음)
		}
	}

	if params.Token == "" {
		return &Response{
			StatusCode: 401,
			Error:      "unauthorized - token required",
		}, nil
	}

	// Bearer 토큰 파싱
	token := params.Token
	if len(token) > 7 && token[:7] == "Bearer " {
		token = token[7:]
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	// 세션 조회
	session, err := e.db.GetSessionByToken(token)
	if err != nil {
		return &Response{
			StatusCode: 401,
			Error:      "invalid token",
		}, nil
	}

	// 세션 만료 확인
	if time.Now().After(session.ExpiresAt) {
		e.db.DeleteSession(token)
		return &Response{
			StatusCode: 401,
			Error:      "token expired",
		}, nil
	}

	// 사용자 정보 조회
	user, err := e.db.GetUserByID(session.UserID)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      "failed to get user",
		}, nil
	}

	// PasswordHash 제거
	user.PasswordHash = ""

	result := map[string]interface{}{
		"valid": true,
		"user":  user,
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleGetProfile(req *Request) (*Response, error) {
	var params struct {
		Username string `json:"username"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	user, err := e.db.GetUserByUsername(params.Username)
	if err != nil {
		return &Response{
			StatusCode: 404,
			Error:      "user not found",
		}, nil
	}

	// PasswordHash 제거
	user.PasswordHash = ""

	data, _ := json.Marshal(user)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleUpdateProfile(req *Request) (*Response, error) {
	var params struct {
		UserID   int    `json:"user_id"`
		Nickname string `json:"nickname"`
		Email    string `json:"email"`
		Bio      string `json:"bio"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	if err := e.db.UpdateUserProfile(params.UserID, params.Nickname, params.Email, params.Bio); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to update profile: %v", err),
		}, nil
	}

	// 업데이트된 사용자 정보 조회
	user, err := e.db.GetUserByID(params.UserID)
	if err != nil {
		return &Response{
			StatusCode: 404,
			Error:      "user not found",
		}, nil
	}

	user.PasswordHash = ""
	data, _ := json.Marshal(user)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleChangePassword(req *Request) (*Response, error) {
	var params struct {
		UserID      int    `json:"user_id"`
		OldPassword string `json:"old_password"`
		NewPassword string `json:"new_password"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	if len(params.NewPassword) < 8 {
		return &Response{
			StatusCode: 400,
			Error:      "new password must be at least 8 characters",
		}, nil
	}

	if err := e.db.ChangePassword(params.UserID, params.OldPassword, params.NewPassword); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to change password: %v", err),
		}, nil
	}

	result := map[string]interface{}{
		"message": "password changed successfully",
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

// ==================== Admin Handlers ====================

func (e *Engine) handleGetAllUsers(req *Request) (*Response, error) {
	var params struct {
		Limit  int `json:"limit"`
		Offset int `json:"offset"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		params.Limit = 50
		params.Offset = 0
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	users, err := e.db.GetAllUsers(params.Limit, params.Offset)
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("failed to get users: %v", err),
		}, nil
	}

	// PasswordHash 제거
	for i := range users {
		users[i].PasswordHash = ""
	}

	data, _ := json.Marshal(users)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleBlockUser(req *Request) (*Response, error) {
	var params struct {
		UserID    int    `json:"user_id"`
		BlockedBy int    `json:"blocked_by"`
		BlockType string `json:"type"` // temporary, permanent
		Reason    string `json:"reason"`
		Duration  int    `json:"duration"` // 일 단위 (temporary일 경우)
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	var blockUntil *time.Time
	if params.BlockType == "temporary" && params.Duration > 0 {
		until := time.Now().Add(time.Duration(params.Duration) * 24 * time.Hour)
		blockUntil = &until
	}

	if err := e.db.BlockUser(params.UserID, params.BlockedBy, params.BlockType, params.Reason, blockUntil); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to block user: %v", err),
		}, nil
	}

	result := map[string]interface{}{
		"message": "user blocked successfully",
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleUnblockUser(req *Request) (*Response, error) {
	var params struct {
		UserID int `json:"user_id"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	if err := e.db.UnblockUser(params.UserID); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to unblock user: %v", err),
		}, nil
	}

	result := map[string]interface{}{
		"message": "user unblocked successfully",
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleWarnUser(req *Request) (*Response, error) {
	var params struct {
		UserID   int    `json:"user_id"`
		IssuedBy int    `json:"issued_by"`
		Reason   string `json:"reason"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	if err := e.db.AddWarning(params.UserID, params.IssuedBy, params.Reason); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to warn user: %v", err),
		}, nil
	}

	result := map[string]interface{}{
		"message": "warning added successfully",
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleUpdateUserRole(req *Request) (*Response, error) {
	var params struct {
		UserID int    `json:"user_id"`
		Role   string `json:"role"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	// 역할 검증
	if params.Role != "user" && params.Role != "moderator" && params.Role != "admin" {
		return &Response{
			StatusCode: 400,
			Error:      "invalid role",
		}, nil
	}

	if err := e.db.UpdateUserRole(params.UserID, params.Role); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to update role: %v", err),
		}, nil
	}

	result := map[string]interface{}{
		"message": "role updated successfully",
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleGetBlockedUsers(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	users, err := e.db.GetBlockedUsers()
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("failed to get blocked users: %v", err),
		}, nil
	}

	// PasswordHash 제거
	for i := range users {
		users[i].PasswordHash = ""
	}

	data, _ := json.Marshal(users)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

// ==================== ACL Handlers ====================

func (e *Engine) handleGetACLRules(req *Request) (*Response, error) {
	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	rules, err := e.db.GetACLRules()
	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("failed to get ACL rules: %v", err),
		}, nil
	}

	data, _ := json.Marshal(rules)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleAddACLRule(req *Request) (*Response, error) {
	var rule ACLRule

	if err := json.Unmarshal(req.Payload, &rule); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	if err := e.db.AddACLRule(&rule); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to add ACL rule: %v", err),
		}, nil
	}

	data, _ := json.Marshal(rule)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleDeleteACLRule(req *Request) (*Response, error) {
	var params struct {
		RuleID int `json:"rule_id"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	if err := e.db.DeleteACLRule(params.RuleID); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      fmt.Sprintf("failed to delete ACL rule: %v", err),
		}, nil
	}

	result := map[string]interface{}{
		"message": "ACL rule deleted successfully",
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

func (e *Engine) handleCheckPermission(req *Request) (*Response, error) {
	var params struct {
		Username     string `json:"username"`
		Role         string `json:"role"`
		ResourceType string `json:"resource_type"`
		ResourcePath string `json:"resource_path"`
		Action       string `json:"action"`
	}

	if err := json.Unmarshal(req.Payload, &params); err != nil {
		return &Response{
			StatusCode: 400,
			Error:      "invalid request payload",
		}, nil
	}

	if e.db == nil {
		return &Response{
			StatusCode: 503,
			Error:      "database not available",
		}, nil
	}

	allowed, err := e.db.CheckPermission(
		params.Username, params.Role,
		params.ResourceType, params.ResourcePath, params.Action,
	)

	if err != nil {
		return &Response{
			StatusCode: 500,
			Error:      fmt.Sprintf("failed to check permission: %v", err),
		}, nil
	}

	result := map[string]interface{}{
		"allowed": allowed,
	}

	data, _ := json.Marshal(result)

	return &Response{
		StatusCode: 200,
		Data:       data,
	}, nil
}

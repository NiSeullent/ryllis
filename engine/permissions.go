package main

// CheckBasicPermission은 ACL 전에 기본 권한을 체크합니다
// 반환값: allowed (bool), reason (string)
func CheckBasicPermission(username, role, action string) (bool, string) {
	// 1. 관리자는 모든 권한
	if role == "admin" {
		return true, "admin has all permissions"
	}

	// 2. 읽기 권한은 누구나 (비로그인 포함)
	if action == "read" || action == "view" || action == "list" || action == "get" {
		return true, "read permission granted to everyone"
	}

	// 3. 비로그인 사용자는 읽기만 가능
	if username == "" || role == "" {
		return false, "anonymous users can only read"
	}

	// 4. 일반 회원 (role: user)
	if role == "user" {
		// 쓰기 권한: create, edit, update, delete (본인 콘텐츠에 한함)
		if action == "create" || action == "edit" || action == "update" {
			return true, "authenticated users can create/edit"
		}

		// 삭제는 본인 콘텐츠만 (실제 체크는 handler에서)
		if action == "delete" {
			return true, "users can delete their own content"
		}

		return false, "permission denied for user role"
	}

	// 5. 중재자 (role: moderator)
	if role == "moderator" {
		// 중재자는 거의 모든 권한 (사용자 관리 제외)
		if action != "admin" && action != "ban" && action != "grant_role" {
			return true, "moderator has extended permissions"
		}
		return false, "moderators cannot perform admin actions"
	}

	// 기본값: 거부
	return false, "default deny"
}

// CanUserModifyContent는 사용자가 특정 콘텐츠를 수정/삭제할 수 있는지 확인
func CanUserModifyContent(username, role, contentAuthor string) bool {
	// 관리자와 중재자는 모든 콘텐츠 수정 가능
	if role == "admin" || role == "moderator" {
		return true
	}

	// 일반 사용자는 본인 콘텐츠만 수정 가능
	if role == "user" && username == contentAuthor {
		return true
	}

	return false
}

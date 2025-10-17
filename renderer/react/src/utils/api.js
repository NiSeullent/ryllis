// API 클라이언트 유틸리티

const API_BASE_URL = 'https://nyasenote.moaweb.cloud/api';

class APIError extends Error {
  constructor(message, statusCode) {
    super(message);
    this.name = 'APIError';
    this.statusCode = statusCode;
  }
}

async function fetchAPI(endpoint, options = {}) {
  const url = `${API_BASE_URL}${endpoint}`;
  
  const config = {
    headers: {
      'Content-Type': 'application/json',
      ...options.headers,
    },
    ...options,
  };

  try {
    const response = await fetch(url, config);
    
    if (!response.ok) {
      const errorData = await response.json().catch(() => ({}));
      throw new APIError(
        errorData.error || `HTTP ${response.status}: ${response.statusText}`,
        response.status
      );
    }

    // 204 No Content 처리
    if (response.status === 204) {
      return null;
    }

    return await response.json();
  } catch (error) {
    if (error instanceof APIError) {
      throw error;
    }
    throw new APIError(`네트워크 오류: ${error.message}`, 0);
  }
}

// ==================== Blog API ====================

export const blogAPI = {
  // 블로그 목록 조회
  list: async (limit = 10, offset = 0) => {
    return fetchAPI(`/blog/list`, {
      method: 'POST',
      body: JSON.stringify({ limit, offset }),
    });
  },

  // 블로그 상세 조회
  get: async (id) => {
    return fetchAPI(`/blog/get`, {
      method: 'POST',
      body: JSON.stringify({ id: parseInt(id) }),
    });
  },

  // 블로그 생성
  create: async (postData) => {
    return fetchAPI(`/blog/create`, {
      method: 'POST',
      body: JSON.stringify(postData),
    });
  },

  // 블로그 수정
  update: async (postData) => {
    return fetchAPI(`/blog/update`, {
      method: 'POST',
      body: JSON.stringify(postData),
    });
  },

  // 블로그 삭제
  delete: async (id) => {
    return fetchAPI(`/blog/delete`, {
      method: 'POST',
      body: JSON.stringify({ id: parseInt(id) }),
    });
  },

  // 블로그 검색
  search: async (keyword) => {
    return fetchAPI(`/blog/search`, {
      method: 'POST',
      body: JSON.stringify({ keyword }),
    });
  },
};

// ==================== Wiki API ====================

export const wikiAPI = {
  // 위키 목록 조회
  list: async (limit = 50, offset = 0) => {
    return fetchAPI(`/wiki/list`, {
      method: 'POST',
      body: JSON.stringify({ limit, offset }),
    });
  },

  // 위키 페이지 조회
  get: async (slug) => {
    return fetchAPI(`/wiki/get`, {
      method: 'POST',
      body: JSON.stringify({ slug }),
    });
  },

  // 위키 페이지 생성
  create: async (pageData) => {
    return fetchAPI(`/wiki/create`, {
      method: 'POST',
      body: JSON.stringify(pageData),
    });
  },

  // 위키 페이지 수정
  update: async (pageData, comment = '') => {
    return fetchAPI(`/wiki/update`, {
      method: 'POST',
      body: JSON.stringify({ page: pageData, comment }),
    });
  },

  // 위키 히스토리 조회
  history: async (wikiId, limit = 20) => {
    return fetchAPI(`/wiki/history`, {
      method: 'POST',
      body: JSON.stringify({ wiki_id: parseInt(wikiId), limit }),
    });
  },

  // 위키 검색
  search: async (keyword) => {
    return fetchAPI(`/wiki/search`, {
      method: 'POST',
      body: JSON.stringify({ keyword }),
    });
  },
};

// ==================== Recent API ====================

export const recentAPI = {
  // 최근 블로그 글 조회 (최대 5개)
  posts: async () => {
    return fetchAPI(`/recent/posts`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  // 최근 위키 페이지 조회 (최대 5개)
  wiki: async () => {
    return fetchAPI(`/recent/wiki`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },
};

// ==================== Wiki Utility API ====================

export const wikiUtilAPI = {
  // 제목 배열을 slug 매핑으로 변환
  titleToSlug: async (titles) => {
    return fetchAPI(`/wiki/title-to-slug`, {
      method: 'POST',
      body: JSON.stringify({ titles }),
    });
  },
};

// ==================== ACL API ====================

export const aclAPI = {
  // ACL 규칙 목록 조회
  list: async () => {
    return fetchAPI(`/admin/acl`, {
      method: 'POST',
      body: JSON.stringify({}),
    });
  },

  // ACL 규칙 추가
  add: async (resource, action, role) => {
    return fetchAPI(`/admin/acl/add`, {
      method: 'POST',
      body: JSON.stringify({ resource, action, role }),
    });
  },

  // ACL 규칙 삭제
  delete: async (ruleId) => {
    return fetchAPI(`/admin/acl/delete`, {
      method: 'POST',
      body: JSON.stringify({ rule_id: parseInt(ruleId) }),
    });
  },

  // 권한 확인
  check: async (resource, action) => {
    return fetchAPI(`/admin/acl/check`, {
      method: 'POST',
      body: JSON.stringify({ resource, action }),
    });
  },
};

// ==================== Search API ====================

export const searchAPI = {
  // 인기 검색어 조회
  popular: async (limit = 10) => {
    return fetchAPI(`/search/popular`, {
      method: 'POST',
      body: JSON.stringify({ limit }),
    });
  },
};

// ==================== Helper Functions ====================

export function formatDate(dateString) {
  const date = new Date(dateString);
  return date.toLocaleDateString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
  });
}

export function formatDateTime(dateString) {
  const date = new Date(dateString);
  return date.toLocaleString('ko-KR', {
    year: 'numeric',
    month: 'long',
    day: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export { APIError };


package http

import (
	"bytes"
	"encoding/json"
	"fmt"
	"io"
	"net/http"
	"time"
)

// Client는 개조된 HTTP 클라이언트입니다.
type Client struct {
	client  *http.Client
	timeout time.Duration
}

// NewClient는 새로운 HTTP 클라이언트를 생성합니다.
func NewClient(timeout time.Duration) *Client {
	return &Client{
		client: &http.Client{
			Timeout: timeout,
		},
		timeout: timeout,
	}
}

// Request는 HTTP 요청 구조체입니다.
type Request struct {
	Method  string
	URL     string
	Headers map[string]string
	Body    interface{}
}

// Response는 HTTP 응답 구조체입니다.
type Response struct {
	StatusCode int
	Headers    map[string][]string
	Body       []byte
}

// Do는 HTTP 요청을 실행합니다.
func (c *Client) Do(req *Request) (*Response, error) {
	var bodyReader io.Reader
	if req.Body != nil {
		bodyBytes, err := json.Marshal(req.Body)
		if err != nil {
			return nil, fmt.Errorf("failed to marshal body: %w", err)
		}
		bodyReader = bytes.NewReader(bodyBytes)
	}

	httpReq, err := http.NewRequest(req.Method, req.URL, bodyReader)
	if err != nil {
		return nil, fmt.Errorf("failed to create request: %w", err)
	}

	// 헤더 설정
	for key, value := range req.Headers {
		httpReq.Header.Set(key, value)
	}

	// 요청 실행
	httpResp, err := c.client.Do(httpReq)
	if err != nil {
		return nil, fmt.Errorf("request failed: %w", err)
	}
	defer httpResp.Body.Close()

	// 응답 읽기
	bodyBytes, err := io.ReadAll(httpResp.Body)
	if err != nil {
		return nil, fmt.Errorf("failed to read response: %w", err)
	}

	return &Response{
		StatusCode: httpResp.StatusCode,
		Headers:    httpResp.Header,
		Body:       bodyBytes,
	}, nil
}

// Get은 GET 요청을 실행합니다.
func (c *Client) Get(url string, headers map[string]string) (*Response, error) {
	return c.Do(&Request{
		Method:  "GET",
		URL:     url,
		Headers: headers,
	})
}

// Post는 POST 요청을 실행합니다.
func (c *Client) Post(url string, headers map[string]string, body interface{}) (*Response, error) {
	return c.Do(&Request{
		Method:  "POST",
		URL:     url,
		Headers: headers,
		Body:    body,
	})
}


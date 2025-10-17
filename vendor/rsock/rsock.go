package rsock

import (
	"encoding/binary"
	"fmt"
	"net"
	"sync"
	"time"
)

// RSock는 UDP 기반의 커스텀 소켓 프로토콜입니다.
// .rsock 확장자로 표현되며, Unix socket과는 다른 구조입니다.
type RSock struct {
	Name       string
	conn       *net.UDPConn
	addr       *net.UDPAddr
	handlers   map[string]Handler
	mu         sync.RWMutex
	running    bool
	bufferSize int
}

// Handler는 요청을 처리하는 함수 타입입니다.
type Handler func(req *Request) (*Response, error)

// Request는 RSock 요청 구조체입니다.
type Request struct {
	Route   string
	Payload []byte
	Addr    *net.UDPAddr
}

// Response는 RSock 응답 구조체입니다.
type Response struct {
	StatusCode int
	Data       []byte
	Error      string
}

// Packet은 UDP로 전송되는 패킷 구조입니다.
// [4byte: payload length][n bytes: route][payload]
type Packet struct {
	Route   string
	Payload []byte
}

// NewRSock은 새로운 RSock 인스턴스를 생성합니다.
func NewRSock(name string, port int) (*RSock, error) {
	addr := &net.UDPAddr{
		IP:   net.ParseIP("127.0.0.1"),
		Port: port,
	}

	conn, err := net.ListenUDP("udp", addr)
	if err != nil {
		return nil, fmt.Errorf("failed to create UDP socket: %w", err)
	}

	return &RSock{
		Name:       name,
		conn:       conn,
		addr:       addr,
		handlers:   make(map[string]Handler),
		bufferSize: 65535, // Maximum UDP packet size
	}, nil
}

// Register는 라우트에 핸들러를 등록합니다.
func (rs *RSock) Register(route string, handler Handler) {
	rs.mu.Lock()
	defer rs.mu.Unlock()
	rs.handlers[route] = handler
}

// Start는 RSock 서버를 시작합니다.
func (rs *RSock) Start() error {
	rs.mu.Lock()
	if rs.running {
		rs.mu.Unlock()
		return fmt.Errorf("rsock already running")
	}
	rs.running = true
	rs.mu.Unlock()

	buffer := make([]byte, rs.bufferSize)

	for rs.running {
		n, remoteAddr, err := rs.conn.ReadFromUDP(buffer)
		if err != nil {
			if !rs.running {
				break
			}
			continue
		}

		// 패킷 파싱
		packet, err := parsePacket(buffer[:n])
		if err != nil {
			continue
		}

		// 핸들러 실행 (고루틴으로 병렬 처리)
		go rs.handleRequest(packet, remoteAddr)
	}

	return nil
}

// handleRequest는 요청을 처리합니다.
func (rs *RSock) handleRequest(packet *Packet, remoteAddr *net.UDPAddr) {
	rs.mu.RLock()
	handler, exists := rs.handlers[packet.Route]
	rs.mu.RUnlock()

	var resp *Response
	var err error

	if !exists {
		resp = &Response{
			StatusCode: 404,
			Error:      "route not found",
		}
	} else {
		req := &Request{
			Route:   packet.Route,
			Payload: packet.Payload,
			Addr:    remoteAddr,
		}
		resp, err = handler(req)
		if err != nil {
			resp = &Response{
				StatusCode: 500,
				Error:      err.Error(),
			}
		}
	}

	// 응답 전송
	rs.sendResponse(resp, remoteAddr)
}

// sendResponse는 응답을 전송합니다.
func (rs *RSock) sendResponse(resp *Response, addr *net.UDPAddr) error {
	data := encodeResponse(resp)
	_, err := rs.conn.WriteToUDP(data, addr)
	return err
}

// Send는 다른 RSock으로 요청을 전송합니다.
func (rs *RSock) Send(targetAddr string, route string, payload []byte) (*Response, error) {
	addr, err := net.ResolveUDPAddr("udp", targetAddr)
	if err != nil {
		return nil, fmt.Errorf("invalid address: %w", err)
	}

	packet := &Packet{
		Route:   route,
		Payload: payload,
	}

	data := encodePacket(packet)

	_, err = rs.conn.WriteToUDP(data, addr)
	if err != nil {
		return nil, fmt.Errorf("failed to send packet: %w", err)
	}

	// 응답 대기 (타임아웃 5초)
	rs.conn.SetReadDeadline(time.Now().Add(5 * time.Second))
	defer rs.conn.SetReadDeadline(time.Time{})

	buffer := make([]byte, rs.bufferSize)
	n, _, err := rs.conn.ReadFromUDP(buffer)
	if err != nil {
		return nil, fmt.Errorf("failed to receive response: %w", err)
	}

	return parseResponse(buffer[:n])
}

// Close는 RSock을 종료합니다.
func (rs *RSock) Close() error {
	rs.mu.Lock()
	rs.running = false
	rs.mu.Unlock()
	return rs.conn.Close()
}

// GetAddress는 RSock의 주소를 반환합니다.
func (rs *RSock) GetAddress() string {
	return rs.addr.String()
}

// parsePacket은 바이트 배열을 Packet으로 파싱합니다.
// Format: [2byte: route length][n bytes: route][payload]
func parsePacket(data []byte) (*Packet, error) {
	if len(data) < 2 {
		return nil, fmt.Errorf("packet too short")
	}

	routeLen := binary.BigEndian.Uint16(data[0:2])
	if len(data) < int(2+routeLen) {
		return nil, fmt.Errorf("invalid packet format")
	}

	route := string(data[2 : 2+routeLen])
	payload := data[2+routeLen:]

	return &Packet{
		Route:   route,
		Payload: payload,
	}, nil
}

// encodePacket은 Packet을 바이트 배열로 인코딩합니다.
func encodePacket(packet *Packet) []byte {
	routeBytes := []byte(packet.Route)
	routeLen := uint16(len(routeBytes))

	data := make([]byte, 2+routeLen+uint16(len(packet.Payload)))
	binary.BigEndian.PutUint16(data[0:2], routeLen)
	copy(data[2:], routeBytes)
	copy(data[2+routeLen:], packet.Payload)

	return data
}

// encodeResponse는 Response를 바이트 배열로 인코딩합니다.
// Format: [2byte: status code][2byte: error length][error string][data]
func encodeResponse(resp *Response) []byte {
	errorBytes := []byte(resp.Error)
	errorLen := uint16(len(errorBytes))

	data := make([]byte, 4+errorLen+uint16(len(resp.Data)))
	binary.BigEndian.PutUint16(data[0:2], uint16(resp.StatusCode))
	binary.BigEndian.PutUint16(data[2:4], errorLen)
	copy(data[4:], errorBytes)
	copy(data[4+errorLen:], resp.Data)

	return data
}

// parseResponse는 바이트 배열을 Response로 파싱합니다.
func parseResponse(data []byte) (*Response, error) {
	if len(data) < 4 {
		return nil, fmt.Errorf("response too short")
	}

	statusCode := binary.BigEndian.Uint16(data[0:2])
	errorLen := binary.BigEndian.Uint16(data[2:4])

	if len(data) < int(4+errorLen) {
		return nil, fmt.Errorf("invalid response format")
	}

	errorMsg := string(data[4 : 4+errorLen])
	responseData := data[4+errorLen:]

	return &Response{
		StatusCode: int(statusCode),
		Data:       responseData,
		Error:      errorMsg,
	}, nil
}


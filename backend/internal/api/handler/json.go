package handler

import (
	"encoding/json"
	"errors"
	"fmt"
	"io"
	"net/http"
)

// APIResponse standardizes the JSON envelope for all HTTP endpoints
type APIResponse struct {
	Success bool        `json:"success"`
	Message string      `json:"message,omitempty"`
	Data    interface{} `json:"data,omitempty"`
	Error   string      `json:"error,omitempty"`
}

// validator is a consumer-driven interface: any struct with Validate() will be automatically checked
type validator interface {
	Validate() error
}

// readJSON decodes incoming HTTP request JSON body into target and runs Validate() if supported
func readJSON(r *http.Request, target interface{}) error {
	if r.Body == nil {
		return errors.New("بدنه درخواست (Request Body) خالی است")
	}
	defer r.Body.Close()

	if err := json.NewDecoder(r.Body).Decode(target); err != nil {
		if errors.Is(err, io.EOF) {
			return errors.New("بدنه درخواست JSON خالی است")
		}
		return fmt.Errorf("فرمت داده‌های ارسالی JSON نامعتبر است: %w", err)
	}

	if v, ok := target.(validator); ok {
		if err := v.Validate(); err != nil {
			return err
		}
	}

	return nil
}

// writeJSON serializes data as JSON and sets the appropriate HTTP status code and header
func writeJSON(w http.ResponseWriter, status int, data interface{}) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(data)
}

// writeOK responds with HTTP 200 OK and data envelope
func writeOK(w http.ResponseWriter, data interface{}) {
	writeJSON(w, http.StatusOK, APIResponse{
		Success: true,
		Data:    data,
	})
}

// writeCreated responds with HTTP 201 Created and data envelope
func writeCreated(w http.ResponseWriter, data interface{}) {
	writeJSON(w, http.StatusCreated, APIResponse{
		Success: true,
		Data:    data,
	})
}

// writeError writes a standardized JSON error response
func writeError(w http.ResponseWriter, status int, message string) {
	writeJSON(w, status, APIResponse{
		Success: false,
		Error:   message,
	})
}

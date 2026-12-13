package tests

import (
	"bytes"
	"net/http"
	"net/http/httptest"
	"testing"
	"wallet-observer/internal/domain"
)

type dummyValidatable struct {
	Name string `json:"name"`
	Age  int    `json:"age"`
}

func (d *dummyValidatable) Validate() error {
	if d.Name == "" {
		return &customErr{msg: "name is required"}
	}
	if d.Age <= 0 {
		return &customErr{msg: "age must be positive"}
	}
	return nil
}

type customErr struct {
	msg string
}

func (e *customErr) Error() string {
	return e.msg
}

func TestLoginValidationViaHandler(t *testing.T) {
	// Test valid LoginInput validation
	validLogin := &domain.LoginInput{
		Username: "admin",
		Password: "strongpassword123",
	}
	if err := validLogin.Validate(); err != nil {
		t.Fatalf("expected valid login, got: %v", err)
	}

	// Test invalid short password
	invalidLogin := &domain.LoginInput{
		Username: "admin",
		Password: "123",
	}
	if err := invalidLogin.Validate(); err == nil {
		t.Fatal("expected error for short password, got nil")
	}
}

func TestDummyRequestValidation(t *testing.T) {
	dummy := &dummyValidatable{
		Name: "Alice",
		Age:  30,
	}
	if err := dummy.Validate(); err != nil {
		t.Fatalf("expected valid dummy, got: %v", err)
	}

	dummyBad := &dummyValidatable{
		Name: "",
		Age:  30,
	}
	if err := dummyBad.Validate(); err == nil {
		t.Fatal("expected error for empty name, got nil")
	}
}

// Ensure test compiles httptest and bytes
func TestHTTPTestMock(t *testing.T) {
	req := httptest.NewRequest("POST", "/test", bytes.NewBufferString(`{}`))
	if req.Method != http.MethodPost {
		t.Fatalf("expected POST")
	}
}


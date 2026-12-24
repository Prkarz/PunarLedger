package config

import (
	"errors"
	"os"
	"time"
)

// Token lifetimes.
// Access tokens are short because a JWT cannot be revoked once issued.
// Refresh tokens are long because collectors may be offline for days.
const (
	AccessTokenTTL  = 15 * time.Minute
	RefreshTokenTTL = 30 * 24 * time.Hour
)

var jwtSecret []byte

// LoadJWTSecret reads JWT_SECRET once at startup.
// There is deliberately NO fallback value: a missing secret must stop the server.
func LoadJWTSecret() error {
	s := os.Getenv("JWT_SECRET")
	if len(s) < 32 {
		return errors.New("JWT_SECRET must be set and at least 32 characters long")
	}
	jwtSecret = []byte(s)
	return nil
}

// SetJWTSecret is used by tests.
func SetJWTSecret(secret []byte) {
	jwtSecret = secret
}

func GetJWTSecret() []byte {
	return jwtSecret
}

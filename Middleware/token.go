package middleWare

import (
	"errors"
	"fmt"
	"time"

	"github.com/Prkarz/punarledger/config"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

const (
	TokenAccess  = "access"
	TokenRefresh = "refresh"
)

var ErrInvalidToken = errors.New("invalid token")

// Claims is the information written on the token.
// Anyone can READ it, so never put secrets in here.
type Claims struct {
	UserID       uuid.UUID `json:"user_id"`
	EnterpriseID uuid.UUID `json:"enterprise_id"`
	Role         string    `json:"role"`       // admin | supervisor | collector
	TokenType    string    `json:"token_type"` // access | refresh

	// Standard fields: exp (expiry), iat (issued at)
	jwt.RegisteredClaims
}

func newToken(userID, enterpriseID uuid.UUID, role, tokenType string, ttl time.Duration) (string, error) {
	secret := config.GetJWTSecret()
	if len(secret) == 0 {
		return "", errors.New("jwt secret is not configured")
	}
	now := time.Now()
	claims := Claims{
		UserID:       userID,
		EnterpriseID: enterpriseID,
		Role:         role,
		TokenType:    tokenType,
		RegisteredClaims: jwt.RegisteredClaims{
			IssuedAt:  jwt.NewNumericDate(now),
			ExpiresAt: jwt.NewNumericDate(now.Add(ttl)),
		},
	}
	return jwt.NewWithClaims(jwt.SigningMethodHS256, claims).SignedString(secret)
}

func CreateAccessToken(userID, enterpriseID uuid.UUID, role string) (string, error) {
	return newToken(userID, enterpriseID, role, TokenAccess, config.AccessTokenTTL)
}

func CreateRefreshToken(userID, enterpriseID uuid.UUID, role string) (string, error) {
	return newToken(userID, enterpriseID, role, TokenRefresh, config.RefreshTokenTTL)
}

// ParseToken verifies the signature (HS256 only), the expiry, the token type
// and that the required claims are present and well formed.
func ParseToken(raw, expectedType string) (*Claims, error) {
	secret := config.GetJWTSecret()
	if len(secret) == 0 {
		return nil, errors.New("jwt secret is not configured")
	}

	claims := &Claims{}
	token, err := jwt.ParseWithClaims(
		raw,
		claims,
		func(t *jwt.Token) (any, error) { return secret, nil },
		jwt.WithValidMethods([]string{"HS256"}),
		jwt.WithExpirationRequired(),
	)
	if err != nil {
		return nil, fmt.Errorf("%w: %v", ErrInvalidToken, err)
	}
	if !token.Valid {
		return nil, fmt.Errorf("%w: token not valid", ErrInvalidToken)
	}
	if claims.TokenType != expectedType {
		return nil, fmt.Errorf("%w: expected %s token, got %q", ErrInvalidToken, expectedType, claims.TokenType)
	}
	// A missing UUID claim decodes to uuid.Nil, not an error, so check it.
	if claims.UserID == uuid.Nil || claims.EnterpriseID == uuid.Nil {
		return nil, fmt.Errorf("%w: user_id or enterprise_id missing", ErrInvalidToken)
	}
	switch claims.Role {
	case "admin", "supervisor", "collector":
	default:
		return nil, fmt.Errorf("%w: unknown role %q", ErrInvalidToken, claims.Role)
	}
	return claims, nil
}

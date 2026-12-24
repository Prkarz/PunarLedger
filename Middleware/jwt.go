package middleWare

import (
	"context"
	"log"
	"net/http"
	"strings"

	"github.com/Prkarz/punarledger/apiresponse"
	"github.com/google/uuid"
)

// Private key type: no other package can collide with these context keys.
type ctxKey int

const (
	ctxUserID ctxKey = iota
	ctxEnterpriseID
	ctxRole
)

// Accessors: handlers use these and never touch the context directly.
// They return the zero value (uuid.Nil or "") if the middleware did not run.

func UserIDFromContext(r *http.Request) uuid.UUID {
	v, _ := r.Context().Value(ctxUserID).(uuid.UUID)
	return v
}

func EnterpriseIDFromContext(r *http.Request) uuid.UUID {
	v, _ := r.Context().Value(ctxEnterpriseID).(uuid.UUID)
	return v
}

func RoleFromContext(r *http.Request) string {
	v, _ := r.Context().Value(ctxRole).(string)
	return v
}

// unauthorized logs the real reason on the server but tells the client only
// "log in again". Never log the token itself.
func unauthorized(w http.ResponseWriter, reason string) {
	log.Printf("[AUTH] 401: %s", reason)
	apiresponse.WriteError(w, http.StatusUnauthorized, "unauthorized", "Authentication required. Please log in again.")
}

func bearerToken(r *http.Request) (string, bool) {
	h := strings.TrimSpace(r.Header.Get("Authorization"))
	parts := strings.SplitN(h, " ", 2)
	if len(parts) != 2 || !strings.EqualFold(parts[0], "Bearer") {
		return "", false
	}
	tok := strings.TrimSpace(parts[1])
	return tok, tok != ""
}

// JWT_Middleware accepts ACCESS tokens only. Refresh tokens are rejected here.
func JWT_Middleware(next http.HandlerFunc) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		raw, ok := bearerToken(r)
		if !ok {
			unauthorized(w, "missing or malformed Authorization header")
			return
		}
		claims, err := ParseToken(raw, TokenAccess)
		if err != nil {
			unauthorized(w, err.Error())
			return
		}
		ctx := context.WithValue(r.Context(), ctxUserID, claims.UserID)
		ctx = context.WithValue(ctx, ctxEnterpriseID, claims.EnterpriseID)
		ctx = context.WithValue(ctx, ctxRole, claims.Role)
		next(w, r.WithContext(ctx))
	}
}

// Require_Role must be used INSIDE JWT_Middleware:
//
//	middleWare.JWT_Middleware(middleWare.Require_Role(handler, "admin", "supervisor"))
func Require_Role(next http.HandlerFunc, roles ...string) http.HandlerFunc {
	return func(w http.ResponseWriter, r *http.Request) {
		role := RoleFromContext(r)
		if role == "" {
			unauthorized(w, "no role in context (Require_Role used without JWT_Middleware?)")
			return
		}
		for _, allowed := range roles {
			if role == allowed {
				next(w, r)
				return
			}
		}
		apiresponse.WriteError(w, http.StatusForbidden, "forbidden", "You do not have permission to perform this action.")
	}
}

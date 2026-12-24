package middleWare

import (
	"net/http"
	"net/http/httptest"
	"strings"
	"testing"
	"time"

	"github.com/Prkarz/punarledger/config"
	"github.com/golang-jwt/jwt/v5"
	"github.com/google/uuid"
)

const testSecret = "test-secret-test-secret-test-secret-12345"

func setup(t *testing.T) {
	t.Helper()
	config.SetJWTSecret([]byte(testSecret))
}

func TestRoundTrip(t *testing.T) {
	setup(t)
	uid, eid := uuid.New(), uuid.New()
	tok, err := CreateAccessToken(uid, eid, "admin")
	if err != nil {
		t.Fatal(err)
	}
	c, err := ParseToken(tok, TokenAccess)
	if err != nil {
		t.Fatal(err)
	}
	if c.UserID != uid || c.EnterpriseID != eid || c.Role != "admin" || c.TokenType != TokenAccess {
		t.Fatalf("claims do not match: %+v", c)
	}
}

func TestExpiredTokenRejected(t *testing.T) {
	setup(t)
	tok, err := newToken(uuid.New(), uuid.New(), "admin", TokenAccess, -time.Minute)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := ParseToken(tok, TokenAccess); err == nil {
		t.Fatal("expired token was accepted")
	}
}

func TestWrongSecretRejected(t *testing.T) {
	setup(t)
	tok, _ := CreateAccessToken(uuid.New(), uuid.New(), "admin")
	config.SetJWTSecret([]byte("a-completely-different-secret-value-999"))
	if _, err := ParseToken(tok, TokenAccess); err == nil {
		t.Fatal("token signed with another secret was accepted")
	}
}

func TestTamperedPayloadRejected(t *testing.T) {
	setup(t)
	a, _ := CreateAccessToken(uuid.New(), uuid.New(), "collector")
	b, _ := CreateAccessToken(uuid.New(), uuid.New(), "admin")
	pa, pb := strings.Split(a, "."), strings.Split(b, ".")
	// header and signature of A, payload of B
	tampered := pa[0] + "." + pb[1] + "." + pa[2]
	if _, err := ParseToken(tampered, TokenAccess); err == nil {
		t.Fatal("tampered token was accepted")
	}
}

func TestAlgNoneRejected(t *testing.T) {
	setup(t)
	claims := Claims{
		UserID:       uuid.New(),
		EnterpriseID: uuid.New(),
		Role:         "admin",
		TokenType:    TokenAccess,
		RegisteredClaims: jwt.RegisteredClaims{
			ExpiresAt: jwt.NewNumericDate(time.Now().Add(time.Hour)),
		},
	}
	tok, err := jwt.NewWithClaims(jwt.SigningMethodNone, claims).SignedString(jwt.UnsafeAllowNoneSignatureType)
	if err != nil {
		t.Fatal(err)
	}
	if _, err := ParseToken(tok, TokenAccess); err == nil {
		t.Fatal("alg=none token was accepted")
	}
}

func TestTokenTypesNotInterchangeable(t *testing.T) {
	setup(t)
	uid, eid := uuid.New(), uuid.New()
	access, _ := CreateAccessToken(uid, eid, "admin")
	refresh, _ := CreateRefreshToken(uid, eid, "admin")
	if _, err := ParseToken(refresh, TokenAccess); err == nil {
		t.Fatal("refresh token accepted as access token")
	}
	if _, err := ParseToken(access, TokenRefresh); err == nil {
		t.Fatal("access token accepted as refresh token")
	}
}

func TestMissingClaimsRejected(t *testing.T) {
	setup(t)
	tok, _ := newToken(uuid.Nil, uuid.New(), "admin", TokenAccess, time.Minute)
	if _, err := ParseToken(tok, TokenAccess); err == nil {
		t.Fatal("token with nil user_id was accepted")
	}
	tok, _ = newToken(uuid.New(), uuid.New(), "hacker", TokenAccess, time.Minute)
	if _, err := ParseToken(tok, TokenAccess); err == nil {
		t.Fatal("token with unknown role was accepted")
	}
}

func TestMiddlewareAndRoles(t *testing.T) {
	setup(t)
	uid, eid := uuid.New(), uuid.New()
	collector, _ := CreateAccessToken(uid, eid, "collector")
	admin, _ := CreateAccessToken(uid, eid, "admin")
	refresh, _ := CreateRefreshToken(uid, eid, "admin")

	adminOnly := JWT_Middleware(Require_Role(func(w http.ResponseWriter, r *http.Request) {
		if UserIDFromContext(r) != uid || EnterpriseIDFromContext(r) != eid || RoleFromContext(r) != "admin" {
			t.Error("context values are wrong")
		}
		w.WriteHeader(http.StatusOK)
	}, "admin"))

	cases := []struct {
		name   string
		header string
		want   int
	}{
		{"no header", "", http.StatusUnauthorized},
		{"bearer with nothing", "Bearer ", http.StatusUnauthorized},
		{"garbage token", "Bearer abc.def.ghi", http.StatusUnauthorized},
		{"refresh token on normal route", "Bearer " + refresh, http.StatusUnauthorized},
		{"collector on admin route", "Bearer " + collector, http.StatusForbidden},
		{"admin on admin route", "Bearer " + admin, http.StatusOK},
		{"lowercase bearer is accepted", "bearer " + admin, http.StatusOK},
	}
	for _, tc := range cases {
		t.Run(tc.name, func(t *testing.T) {
			req := httptest.NewRequest(http.MethodGet, "/x", nil)
			if tc.header != "" {
				req.Header.Set("Authorization", tc.header)
			}
			rec := httptest.NewRecorder()
			adminOnly(rec, req)
			if rec.Code != tc.want {
				t.Fatalf("got %d, want %d (body: %s)", rec.Code, tc.want, rec.Body.String())
			}
		})
	}
}

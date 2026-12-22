package models

import (
	"database/sql"
	"encoding/json"
	"time"

	"github.com/google/uuid"
	"github.com/shopspring/decimal"
)

type Money struct {
	decimal.Decimal
}

func (m Money) MarshalJSON() ([]byte, error) {
	return json.Marshal(m.StringFixed(2))
}

const (
	RoleAdmin      = "admin"
	RoleSupervisor = "supervisor"
	RoleCollector  = "collector"
)

const (
	TargetCollections = "collections"
	TargetSales       = "sales"
	TargetPayments    = "payments"
	TargetAllocations = "payment_allocations"
)

const (
	OpCollectionCreate = "collection.create"
	OpSaleCreate       = "sale.create"
	OpPaymentCreate    = "payment.create"
	OpAllocationCreate = "allocation.create"
	OpCorrectionCreate = "correction.create"
)

const (
	SyncAccepted  = "accepted"
	SyncDuplicate = "duplicate"
	SyncRejected  = "rejected"
)

const (
	EntityWard       = "ward"
	EntityEnterprise = "enterprise"
	EntityUser       = "user"
	EntityMaterial   = "material"
	EntitySource     = "source"
	EntityRecycler   = "recycler"
	EntityCollection = "collection"
	EntitySale       = "sale"
	EntityPayment    = "payment"
	EntityAllocation = "allocation"
	EntityCorrection = "correction"
)

type ErrorBody struct {
	Error ErrorDetail `json:"error"`
}

type ErrorDetail struct {
	Code    string            `json:"code"`
	Message string            `json:"message"`
	Fields  map[string]string `json:"fields,omitempty"`
}

type ListResponse[T any] struct {
	Items      []T     `json:"items"`
	NextCursor *string `json:"next_cursor"`
}

type Ward struct {
	ID        uuid.UUID `json:"id"`
	Name      string    `json:"name"`
	City      string    `json:"city"`
	UpdatedAt time.Time `json:"updated_at"`
}

type Enterprise struct {
	ID        uuid.UUID `json:"id"`
	Name      string    `json:"name"`
	WardID    uuid.UUID `json:"ward_id"`
	CreatedAt time.Time `json:"created_at"`
	UpdatedAt time.Time `json:"updated_at"`
}

type User struct {
	ID           uuid.UUID `json:"id"`
	EnterpriseID uuid.UUID `json:"enterprise_id"`
	FullName     string    `json:"full_name"`
	PhoneNumber  string    `json:"phone_number"`
	Role         string    `json:"role"`
	IsActive     bool      `json:"is_active"`
	PasswordHash string    `json:"-"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type Device struct {
	ID         uuid.UUID `json:"id"`
	UserID     uuid.UUID `json:"user_id"`
	DeviceName string    `json:"device_name"`
	LastSeenAt time.Time `json:"last_seen_at"`
}

type Material struct {
	ID           uuid.UUID `json:"id"`
	Name         string    `json:"name"`
	DefaultPrice Money     `json:"default_price"`
	IsActive     bool      `json:"is_active"`
	UpdatedAt    time.Time `json:"updated_at"`
}

type Source struct {
	ID         uuid.UUID `json:"id"`
	Name       string    `json:"name"`
	SourceType string    `json:"source_type"`
	Address    string    `json:"address"`
	IsActive   bool      `json:"is_active"`
	UpdatedAt  time.Time `json:"updated_at"`
}

type Recycler struct {
	ID          uuid.UUID `json:"id"`
	FullName    string    `json:"full_name"`
	PhoneNumber string    `json:"phone_number"`
	Address     string    `json:"address"`
	IsActive    bool      `json:"is_active"`
	UpdatedAt   time.Time `json:"updated_at"`
}

type CollectionItem struct {
	ID          uuid.UUID `json:"id"`
	MaterialID  uuid.UUID `json:"material_id"`
	WeightGrams int       `json:"weight_grams"`
	UnitPrice   Money     `json:"unit_price"`
}

type Collection struct {
	ID             uuid.UUID        `json:"id"`
	SourceID       *uuid.UUID       `json:"source_id"`
	CollectorID    uuid.UUID        `json:"collector_id"`
	DeviceID       uuid.UUID        `json:"device_id"`
	DeviceSequence int64            `json:"device_sequence"`
	CollectedAt    time.Time        `json:"collected_at"`
	Items          []CollectionItem `json:"items"`
}

type SaleItem struct {
	ID          uuid.UUID `json:"id"`
	MaterialID  uuid.UUID `json:"material_id"`
	WeightGrams int       `json:"weight_grams"`
	UnitPrice   Money     `json:"unit_price"`
}

type Sale struct {
	ID             uuid.UUID  `json:"id"`
	RecyclerID     uuid.UUID  `json:"recycler_id"`
	CreatedBy      uuid.UUID  `json:"created_by"`
	SaleDate       time.Time  `json:"sale_date"`
	VehicleNumber  string     `json:"vehicle_number"`
	Note           *string    `json:"note"`
	SequenceNumber int64      `json:"sequence_number"`
	Items          []SaleItem `json:"items"`
}

type Payment struct {
	ID              uuid.UUID `json:"id"`
	RecyclerID      uuid.UUID `json:"recycler_id"`
	CreatedBy       uuid.UUID `json:"created_by"`
	Amount          Money     `json:"amount"`
	PaymentDate     time.Time `json:"payment_date"`
	PaymentMethod   string    `json:"payment_method"`
	ReferenceNumber *string   `json:"reference_number"`
	SequenceNumber  int64     `json:"sequence_number"`
}

type PaymentAllocation struct {
	ID        uuid.UUID `json:"id"`
	PaymentID uuid.UUID `json:"payment_id"`
	SaleID    uuid.UUID `json:"sale_id"`
	Amount    Money     `json:"amount"`
}

type Correction struct {
	ID          uuid.UUID `json:"id"`
	TargetTable string    `json:"target_table"`
	TargetID    uuid.UUID `json:"target_id"`
	Reason      string    `json:"reason"`
	CreatedBy   uuid.UUID `json:"created_by"`
	CreatedAt   time.Time `json:"created_at"`
}

type SetupRegisterRequest struct {
	Ward       SetupWard       `json:"ward"`
	Enterprise SetupEnterprise `json:"enterprise"`
	Admin      SetupAdmin      `json:"admin"`
}

type SetupWard struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"name"`
	City string    `json:"city"`
}

type SetupEnterprise struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"name"`
}

type SetupAdmin struct {
	ID          uuid.UUID `json:"id"`
	FullName    string    `json:"full_name"`
	PhoneNumber string    `json:"phone_number"`
	Password    string    `json:"password"`
}

type LoginUserRequest struct {
	PhoneNumber string `json:"phone_number"`
	Password    string `json:"password"`
}

type RefreshTokenRequest struct {
	RefreshToken string `json:"refresh_token"`
}

type LoginResponse struct {
	AccessToken  string `json:"access_token"`
	RefreshToken string `json:"refresh_token"`
	ExpiresIn    int    `json:"expires_in"`
	User         User   `json:"user"`
}

type ChangePasswordRequest struct {
	OldPassword string `json:"old_password"`
	NewPassword string `json:"new_password"`
}

type CreateUserRequest struct {
	ID          uuid.UUID `json:"id"`
	FullName    string    `json:"full_name"`
	PhoneNumber string    `json:"phone_number"`
	Role        string    `json:"role"`
	Password    string    `json:"password"`
}

type UpdateUserRequest struct {
	ID          uuid.UUID `json:"id"`
	FullName    string    `json:"full_name"`
	PhoneNumber string    `json:"phone_number"`
	Role        string    `json:"role"`
	IsActive    bool      `json:"is_active"`
}

type CreateMaterialRequest struct {
	ID           uuid.UUID `json:"id"`
	Name         string    `json:"name"`
	DefaultPrice Money     `json:"default_price"`
}

type UpdateMaterialRequest struct {
	ID           uuid.UUID `json:"id"`
	Name         string    `json:"name"`
	DefaultPrice Money     `json:"default_price"`
	IsActive     bool      `json:"is_active"`
}

type CreateSourceRequest struct {
	ID         uuid.UUID `json:"id"`
	Name       string    `json:"name"`
	SourceType string    `json:"source_type"`
	Address    string    `json:"address"`
}

type UpdateSourceRequest struct {
	ID         uuid.UUID `json:"id"`
	Name       string    `json:"name"`
	SourceType string    `json:"source_type"`
	Address    string    `json:"address"`
	IsActive   bool      `json:"is_active"`
}

type CreateRecyclerRequest struct {
	ID          uuid.UUID `json:"id"`
	FullName    string    `json:"full_name"`
	PhoneNumber string    `json:"phone_number"`
	Address     string    `json:"address"`
}

type UpdateRecyclerRequest struct {
	ID          uuid.UUID `json:"id"`
	FullName    string    `json:"full_name"`
	PhoneNumber string    `json:"phone_number"`
	Address     string    `json:"address"`
	IsActive    bool      `json:"is_active"`
}

type CollectionItemRequest struct {
	ID          uuid.UUID `json:"id"`
	MaterialID  uuid.UUID `json:"material_id"`
	WeightGrams int       `json:"weight_grams"`
	UnitPrice   Money     `json:"unit_price"`
}

type CreateCollectionRequest struct {
	ID             uuid.UUID               `json:"id"`
	SourceID       *uuid.UUID              `json:"source_id"`
	DeviceID       uuid.UUID               `json:"device_id"`
	DeviceSequence int64                   `json:"device_sequence"`
	CollectedAt    time.Time               `json:"collected_at"`
	Items          []CollectionItemRequest `json:"items"`
}

type SaleItemRequest struct {
	ID          uuid.UUID `json:"id"`
	MaterialID  uuid.UUID `json:"material_id"`
	WeightGrams int       `json:"weight_grams"`
	UnitPrice   Money     `json:"unit_price"`
}

type CreateSaleRequest struct {
	ID            uuid.UUID         `json:"id"`
	RecyclerID    uuid.UUID         `json:"recycler_id"`
	SaleDate      time.Time         `json:"sale_date"`
	VehicleNumber string            `json:"vehicle_number"`
	Note          *string           `json:"note"`
	Items         []SaleItemRequest `json:"items"`
}

type CreateSaleResponse struct {
	Sale     Sale     `json:"sale"`
	Warnings []string `json:"warnings"`
}

type CreatePaymentRequest struct {
	ID              uuid.UUID `json:"id"`
	RecyclerID      uuid.UUID `json:"recycler_id"`
	Amount          Money     `json:"amount"`
	PaymentDate     time.Time `json:"payment_date"`
	PaymentMethod   string    `json:"payment_method"`
	ReferenceNumber *string   `json:"reference_number"`
}

type CreateAllocationRequest struct {
	ID        uuid.UUID `json:"id"`
	PaymentID uuid.UUID `json:"payment_id"`
	SaleID    uuid.UUID `json:"sale_id"`
	Amount    Money     `json:"amount"`
}

type CreateCorrectionRequest struct {
	ID          uuid.UUID `json:"id"`
	TargetTable string    `json:"target_table"`
	TargetID    uuid.UUID `json:"target_id"`
	Reason      string    `json:"reason"`
}

type StockRow struct {
	MaterialID     uuid.UUID `json:"material_id"`
	MaterialName   string    `json:"material_name"`
	CollectedGrams int64     `json:"collected_grams"`
	SoldGrams      int64     `json:"sold_grams"`
	StockGrams     int64     `json:"stock_grams"`
}

type RecyclerBalanceRow struct {
	RecyclerID        uuid.UUID `json:"recycler_id"`
	RecyclerName      string    `json:"recycler_name"`
	BilledAmount      Money     `json:"billed_amount"`
	PaidAmount        Money     `json:"paid_amount"`
	OutstandingAmount Money     `json:"outstanding_amount"`
}

type SaleOutstandingRow struct {
	SaleID            uuid.UUID `json:"sale_id"`
	RecyclerID        uuid.UUID `json:"recycler_id"`
	SaleDate          time.Time `json:"sale_date"`
	BilledAmount      Money     `json:"billed_amount"`
	AllocatedAmount   Money     `json:"allocated_amount"`
	OutstandingAmount Money     `json:"outstanding_amount"`
}

type UnallocatedPaymentRow struct {
	PaymentID         uuid.UUID `json:"payment_id"`
	RecyclerID        uuid.UUID `json:"recycler_id"`
	PaymentDate       time.Time `json:"payment_date"`
	Amount            Money     `json:"amount"`
	AllocatedAmount   Money     `json:"allocated_amount"`
	UnallocatedAmount Money     `json:"unallocated_amount"`
}

type SyncDevice struct {
	ID   uuid.UUID `json:"id"`
	Name string    `json:"name"`
}

type SyncOp struct {
	OpID    uuid.UUID       `json:"op_id"`
	Type    string          `json:"type"`
	Payload json.RawMessage `json:"payload"`
}

type SyncPushRequest struct {
	Device SyncDevice `json:"device"`
	Ops    []SyncOp   `json:"ops"`
}

type SyncOpResult struct {
	OpID   uuid.UUID    `json:"op_id"`
	Status string       `json:"status"`
	Error  *ErrorDetail `json:"error,omitempty"`
}

type SyncPushResponse struct {
	Results    []SyncOpResult `json:"results"`
	ServerTime time.Time      `json:"server_time"`
}

type SyncChange struct {
	Seq    int64  `json:"seq"`
	Entity string `json:"entity"`
	Data   any    `json:"data"`
}

type SyncPullResponse struct {
	Changes []SyncChange `json:"changes"`
	NextSeq int64        `json:"next_seq"`
	HasMore bool         `json:"has_more"`
}

type App struct {
	DB        *sql.DB
	JWTSecret []byte
}

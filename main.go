package main

import (
	"database/sql"
	"fmt"
	"log"
	"net/http"
	"os"

	_ "github.com/jackc/pgx/v5/stdlib"
	"github.com/joho/godotenv"
)

func main() {
	err := godotenv.Load()
	if err != nil {
		log.Println("NO .env file found, reading from system environment variables")
	}
	connStr := os.Getenv("DB_URL")
	db, err := sql.Open("pgx", connStr)
	if err != nil {
		log.Fatalf("[DB_CONFIG_ERROR] Failed to configure database connection. Check driver and connection string. Error: %v", err)
	}
	defer db.Close()
	err = db.Ping()
	if err != nil {
		log.Fatalf("[DATABASE_CONNECTION FAILED]CANOOT CONNECT TO POSTGRESQL")
	}
	fmt.Println("Database connection successful")

	mux := http.NewServeMux()

	registerPost := func(pattern string, handler http.HandlerFunc) {
		mux.HandleFunc("POST "+pattern, handler)
	}
	registerGet := func(pattern string, handler http.HandlerFunc) {
		mux.HandleFunc("GET "+pattern, handler)
	}

	// Health (public, outside /api/v1)
	registerGet("/healthz", server.Health_Handler)
	registerGet("/healthz/db", server.Health_DB_Handler)

	// Auth (public except /me)
	registerPost("/setup/register", server.Setup_Register_Handler)
	registerPost("/auth/login", server.User_Login_Handler)
	registerPost("/auth/refresh", server.Token_Refresh_Handler)
	registerGet("/me", middleWare.JWT_Middleware(server.Me_Handler))

	// Users (admin)
	registerPost("/users/create", middleWare.JWT_Middleware(middleWare.Require_Role(server.User_Create_Handler, "admin")))
	registerGet("/users/list", middleWare.JWT_Middleware(middleWare.Require_Role(server.User_List_Handler, "admin", "supervisor")))
	registerPost("/users/update", middleWare.JWT_Middleware(middleWare.Require_Role(server.User_Update_Handler, "admin")))

	// Master data
	registerPost("/materials/create", middleWare.JWT_Middleware(middleWare.Require_Role(server.Material_Create_Handler, "admin")))
	registerGet("/materials/list", middleWare.JWT_Middleware(server.Material_List_Handler))
	registerPost("/materials/update", middleWare.JWT_Middleware(middleWare.Require_Role(server.Material_Update_Handler, "admin")))
	registerPost("/sources/create", middleWare.JWT_Middleware(middleWare.Require_Role(server.Source_Create_Handler, "admin", "supervisor")))
	registerGet("/sources/list", middleWare.JWT_Middleware(server.Source_List_Handler))
	registerPost("/sources/update", middleWare.JWT_Middleware(middleWare.Require_Role(server.Source_Update_Handler, "admin", "supervisor")))
	registerPost("/recyclers/create", middleWare.JWT_Middleware(middleWare.Require_Role(server.Recycler_Create_Handler, "admin", "supervisor")))
	registerGet("/recyclers/list", middleWare.JWT_Middleware(server.Recycler_List_Handler))
	registerPost("/recyclers/update", middleWare.JWT_Middleware(middleWare.Require_Role(server.Recycler_Update_Handler, "admin", "supervisor")))

	// Ledger
	registerPost("/collections/create", middleWare.JWT_Middleware(server.Collection_Create_Handler))
	registerGet("/collections/list", middleWare.JWT_Middleware(server.Collection_List_Handler))
	registerGet("/collections/detail", middleWare.JWT_Middleware(server.Collection_Detail_Handler))
	registerPost("/sales/create", middleWare.JWT_Middleware(middleWare.Require_Role(server.Sale_Create_Handler, "admin", "supervisor")))
	registerGet("/sales/list", middleWare.JWT_Middleware(middleWare.Require_Role(server.Sale_List_Handler, "admin", "supervisor")))
	registerGet("/sales/detail", middleWare.JWT_Middleware(middleWare.Require_Role(server.Sale_Detail_Handler, "admin", "supervisor")))
	registerPost("/payments/create", middleWare.JWT_Middleware(middleWare.Require_Role(server.Payment_Create_Handler, "admin", "supervisor")))
	registerGet("/payments/list", middleWare.JWT_Middleware(middleWare.Require_Role(server.Payment_List_Handler, "admin", "supervisor")))
	registerPost("/allocations/create", middleWare.JWT_Middleware(middleWare.Require_Role(server.Allocation_Create_Handler, "admin", "supervisor")))
	registerGet("/allocations/list", middleWare.JWT_Middleware(middleWare.Require_Role(server.Allocation_List_Handler, "admin", "supervisor")))
	registerPost("/corrections/create", middleWare.JWT_Middleware(middleWare.Require_Role(server.Correction_Create_Handler, "admin", "supervisor")))
	registerGet("/corrections/list", middleWare.JWT_Middleware(middleWare.Require_Role(server.Correction_List_Handler, "admin", "supervisor")))

	// Reports (read from your views)
	registerGet("/reports/stock", middleWare.JWT_Middleware(server.Report_Stock_Handler))
	registerGet("/reports/recycler-balances", middleWare.JWT_Middleware(middleWare.Require_Role(server.Report_Recycler_Balances_Handler, "admin", "supervisor")))
	registerGet("/reports/sale-outstanding", middleWare.JWT_Middleware(middleWare.Require_Role(server.Report_Sale_Outstanding_Handler, "admin", "supervisor")))
	registerGet("/reports/unallocated-payments", middleWare.JWT_Middleware(middleWare.Require_Role(server.Report_Unallocated_Payments_Handler, "admin", "supervisor")))

	// Sync
	registerPost("/sync/push", middleWare.JWT_Middleware(server.Sync_Push_Handler))
	registerGet("/sync/pull", middleWare.JWT_Middleware(server.Sync_Pull_Handler))

	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}
	fmt.Printf("[SERVER_STARTED] Server is running on port %s.\n", port)
	log.Fatal(http.ListenAndServe(":"+port, mux))
}

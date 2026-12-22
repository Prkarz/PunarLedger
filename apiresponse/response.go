package apiresponse

import (
	"encoding/json"
	"log"
	"net/http"

	"github.com/Prkarz/punarledger/models"
)

func WriteJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	if err := json.NewEncoder(w).Encode(payload); err != nil {
		log.Printf("write JSON response: %v", err)
	}
}

func WriteError(w http.ResponseWriter, status int, code, message string) {
	WriteJSON(w, status, models.ErrorBody{
		Error: models.ErrorDetail{
			Code:    code,
			Message: message,
		},
	})
}

package api

import (
	"encoding/json"
)

// The admin PATCH bodies must tell an omitted field ("leave as is") from an explicit null ("clear").
// After decoding, a nil pointer means omitted and a pointer to "" means clear (null or "").

// UnmarshalJSON keeps an omitted handle or bio distinct from an explicit null.
func (p *AdminUserPatch) UnmarshalJSON(data []byte) error {
	type wireAdminUserPatch AdminUserPatch
	var wire struct {
		wireAdminUserPatch
		Handle json.RawMessage `json:"handle"`
		Bio    json.RawMessage `json:"bio"`
	}
	if err := json.Unmarshal(data, &wire); err != nil {
		return err
	}
	*p = AdminUserPatch(wire.wireAdminUserPatch)
	var err error
	if p.Handle, err = clearableString(wire.Handle); err != nil {
		return err
	}
	p.Bio, err = clearableString(wire.Bio)
	return err
}

// UnmarshalJSON keeps an omitted description distinct from an explicit null.
func (p *AdminGroupPatch) UnmarshalJSON(data []byte) error {
	type wireAdminGroupPatch AdminGroupPatch
	var wire struct {
		wireAdminGroupPatch
		Description json.RawMessage `json:"description"`
	}
	if err := json.Unmarshal(data, &wire); err != nil {
		return err
	}
	*p = AdminGroupPatch(wire.wireAdminGroupPatch)
	var err error
	p.Description, err = clearableString(wire.Description)
	return err
}

// clearableString maps an absent field to nil, null to "", and a string to itself.
func clearableString(raw json.RawMessage) (*string, error) {
	if raw == nil {
		return nil, nil
	}
	s := ""
	if string(raw) == "null" {
		return &s, nil
	}
	if err := json.Unmarshal(raw, &s); err != nil {
		return nil, err
	}
	return &s, nil
}

package api

import (
	"encoding/json"
	"testing"
)

func TestAdminUserPatchNulls(t *testing.T) {
	var p AdminUserPatch
	if err := json.Unmarshal([]byte(`{"name":"N","handle":null}`), &p); err != nil {
		t.Fatal(err)
	}
	if p.Name == nil || *p.Name != "N" || p.Handle == nil || *p.Handle != "" || p.Bio != nil {
		t.Fatalf("got %+v", p)
	}
	p = AdminUserPatch{}
	if err := json.Unmarshal([]byte(`{"bio":"hi","profileShared":true}`), &p); err != nil {
		t.Fatal(err)
	}
	if p.Handle != nil || p.Bio == nil || *p.Bio != "hi" || p.ProfileShared == nil || !*p.ProfileShared {
		t.Fatalf("got %+v", p)
	}
}

func TestAdminGroupPatchNulls(t *testing.T) {
	var p AdminGroupPatch
	if err := json.Unmarshal([]byte(`{"description":null}`), &p); err != nil {
		t.Fatal(err)
	}
	if p.Description == nil || *p.Description != "" || p.Name != nil {
		t.Fatalf("got %+v", p)
	}
	p = AdminGroupPatch{}
	if err := json.Unmarshal([]byte(`{"name":"G"}`), &p); err != nil {
		t.Fatal(err)
	}
	if p.Description != nil || p.Name == nil {
		t.Fatalf("got %+v", p)
	}
}

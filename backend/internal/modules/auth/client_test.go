package auth

import (
	"strings"
	"testing"
	"unicode/utf8"
)

func TestClientIP(t *testing.T) {
	for in, want := range map[string]string{
		"203.0.113.9:5555":    "203.0.113.9",
		"203.0.113.9":         "203.0.113.9",
		"[2001:db8::2]:443":   "2001:db8::2",
		"::ffff:192.0.2.1":    "192.0.2.1",
		"[fe80::1%eth0]:1":    "fe80::1",
		"not-an-ip":           "",
		"":                    "",
		"203.0.113.9, 10.0.0": "",
	} {
		if got := clientIP(in); got != want {
			t.Errorf("clientIP(%q) = %q, want %q", in, got, want)
		}
	}
}

func TestTruncateUserAgent(t *testing.T) {
	if got := truncateUserAgent("  agent  "); got != "agent" {
		t.Fatalf("got %q", got)
	}
	long := truncateUserAgent(strings.Repeat("é", 500))
	if utf8.RuneCountInString(long) != maxUserAgent || !utf8.ValidString(long) {
		t.Fatalf("runes = %d", utf8.RuneCountInString(long))
	}
	if got := truncateUserAgent("a\xffb"); got != "ab" {
		t.Fatalf("invalid utf-8 kept: %q", got)
	}
}

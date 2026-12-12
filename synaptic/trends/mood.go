package main

import (
	_ "embed"
	"regexp"
	"strings"
)

// mood.txt lists words and emoji that carry a feeling, in English and in Bulgarian, both
// in Cyrillic and typed in Latin letters. A word ending in * matches any ending.
//
//go:embed mood.txt
var moodFile string

var (
	moodWords, moodStems = map[string]int{}, map[string]int{}
	moodEmoji            = map[rune]int{}
	negations            = map[string]bool{}
	token                = regexp.MustCompile(`[\p{L}\p{M}'’]+`)
	stretched            = regexp.MustCompile(`(a{3,}|e{3,}|i{3,}|o{3,}|u{3,}|y{3,}|s{3,}|z{3,}|w{3,}|v{3,}|n{3,}|t{3,}|k{3,}|а{3,}|е{3,}|и{3,}|о{3,}|у{3,}|я{3,}|м{3,}|в{3,}|р{3,})`)
)

func init() {
	value := 0
	negation := false
	for line := range strings.Lines(moodFile) {
		line = strings.TrimSpace(line)
		switch line {
		case "", "[positive]", "[negative]", "[negation]":
			value, negation = map[string]int{"[positive]": 1, "[negative]": -1, "": value}[line], line == "[negation]"
			continue
		}
		for w := range strings.FieldsSeq(line) {
			first := []rune(w)[0]
			switch {
			case negation:
				negations[w] = true
			case first > 0x2000:
				moodEmoji[first] = value
			case strings.HasSuffix(w, "*"):
				moodStems[strings.TrimSuffix(w, "*")] = value
			default:
				moodWords[w] = value
			}
		}
	}
}

// feeling reads one comment: 1 positive, -1 negative, 0 neutral, mixed or not understood.
// Emoji of one kind count once, however often they are repeated.
func feeling(text string) int {
	score := 0
	text = strings.ToLower(strings.ReplaceAll(text, "’", "'"))
	found := map[rune]bool{}
	for _, r := range text {
		if v, ok := moodEmoji[r]; ok && !found[r] {
			found[r] = true
			score += v
		}
	}
	text = stretched.ReplaceAllStringFunc(text, func(s string) string { return string([]rune(s)[0]) })
	words := token.FindAllString(text, -1)
	for i, w := range words {
		v := moodOf(w)
		if v == 0 {
			continue
		}
		if i > 0 && negations[words[i-1]] || i > 1 && negations[words[i-2]] {
			v = -v
		}
		score += v
	}
	return max(-1, min(1, score))
}

func moodOf(w string) int {
	if v, ok := moodWords[w]; ok {
		return v
	}
	r := []rune(w)
	for n := len(r); n >= 3; n-- {
		if v, ok := moodStems[string(r[:n])]; ok {
			return v
		}
	}
	return 0
}

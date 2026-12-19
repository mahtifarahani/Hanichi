package planning

import (
	"math"
	"time"

	"github.com/mahtifarahani/hanichi/backend/internal/assess"
	"github.com/mahtifarahani/hanichi/backend/internal/roadmap"
)

const (
	MaxSteps             = 96
	SingleCallStepLimit  = 36
	MaxStepsPerBatch     = 30
	MaxPlanBatches       = 4
	DefaultDailyMinutes  = 30
	DefaultDaysPerWeek   = 7
)

// Scope modes accepted by plan generation.
const (
	ScopeFull      = "full"
	ScopeCoreFirst = "core_first"
	ScopeOverview  = "overview"
	ScopeDeepen    = "deepen"
)

// Feasibility statuses returned by EstimateFeasibility.
const (
	FeasibilityOpenEnded   = "open_ended"
	FeasibilityComfortable = "comfortable"
	FeasibilityRealistic   = "realistic"
	FeasibilityTight       = "tight"
	FeasibilityUnrealistic = "unrealistic"
)

// FeasibilityInput collects all deterministic signals needed to estimate study effort and fit.
type FeasibilityInput struct {
	Today            time.Time
	DailyMinutes     int
	StudyDaysPerWeek int
	TargetDate       *time.Time
	Roadmap          *roadmap.ParsedRoadmap
	Concepts         []Concept
	RefDocsChars     int
}

// FeasibilityResult is the deterministic budget/scope estimate shown before generating a plan.
type FeasibilityResult struct {
	Status                   string
	EffectiveDailyMinutes    int
	EffectiveStudyDaysPerWk  int
	EffectiveTargetDate      *time.Time
	RequiredMinutesMin       int
	RequiredMinutesMax       int
	AvailableMinutes         *int
	EstimatedSessions        int
	EstimatedWeeksMin        int
	EstimatedWeeksMax        int
	CoveragePercent          int
	RecommendedTargetDate    *time.Time
	RecommendedDailyMinutes  *int
	SuggestedScopeMode       string
	RoadmapDetected          bool
	RoadmapTitle             string
	RoadmapPhasesCount       int
	RoadmapDurationHint      string
	TotalConceptsCount       int
	SolidConceptsCount       int
}

// EstimateFeasibility computes realistic study effort, budget fit, and corrective suggestions
// deterministically in pure Go (0 AI calls).
func EstimateFeasibility(in FeasibilityInput) FeasibilityResult {
	daily := in.DailyMinutes
	if daily < 15 {
		daily = DefaultDailyMinutes
	}
	if daily > 360 {
		daily = 360
	}
	daysPerWk := in.StudyDaysPerWeek
	if daysPerWk < 1 || daysPerWk > 7 {
		daysPerWk = DefaultDaysPerWeek
	}

	out := FeasibilityResult{
		EffectiveDailyMinutes:   daily,
		EffectiveStudyDaysPerWk: daysPerWk,
		EffectiveTargetDate:     in.TargetDate,
		SuggestedScopeMode:      ScopeFull,
		CoveragePercent:         100,
		TotalConceptsCount:      len(in.Concepts),
	}

	if in.Roadmap != nil && in.Roadmap.HasStructure {
		out.RoadmapDetected = true
		out.RoadmapTitle = in.Roadmap.Title
		out.RoadmapPhasesCount = len(in.Roadmap.Phases)
		if in.Roadmap.Duration != nil {
			out.RoadmapDurationHint = in.Roadmap.Duration.Raw
		}
	}

	// Calculate mastery-weighted discount from concepts when present.
	var conceptRaw, conceptAdj float64
	for _, c := range in.Concepts {
		w := float64(c.EstMinutes)
		if w <= 0 {
			w = 60
		}
		conceptRaw += w
		if assess.IsMasteredForSkip(c.Mastery, c.MasteryConfidence, c.MasterySource) {
			out.SolidConceptsCount++
			conceptAdj += w * 0.15
		} else {
			switch c.Mastery {
			case "solid":
				conceptAdj += w * 0.40
			case "partial":
				conceptAdj += w * 0.60
			case "weak":
				conceptAdj += w * 0.90
			default:
				conceptAdj += w
			}
		}
	}
	discount := 1.0
	if conceptRaw > 0 {
		discount = max(0.15, min(1.0, conceptAdj/conceptRaw))
	}

	var reqMin, reqMax int
	switch {
	case out.RoadmapDetected && in.Roadmap.Duration != nil && in.Roadmap.Duration.WeeksMin > 0 && in.Roadmap.Duration.DailyMinutesMin > 0:
		d := in.Roadmap.Duration
		wMin := d.WeeksMin
		wMax := max(wMin, d.WeeksMax)
		dmMin := d.DailyMinutesMin
		dmMax := max(dmMin, d.DailyMinutesMax)
		reqMin = int(math.Round(float64(wMin) * 5.0 * float64(dmMin) * discount))
		reqMax = int(math.Round(float64(wMax) * 5.0 * float64(dmMax) * discount))
	case out.RoadmapDetected && in.Roadmap.TotalEstMinutes > 0:
		base := float64(in.Roadmap.TotalEstMinutes) * 1.25 * discount
		if conceptAdj*1.25 > base {
			base = conceptAdj * 1.25
		}
		reqMin = int(math.Round(base * 0.80))
		reqMax = int(math.Round(base * 1.25))
	case conceptAdj > 0:
		base := max(180.0, conceptAdj*1.25)
		reqMin = int(math.Round(base * 0.80))
		reqMax = int(math.Round(base * 1.25))
	case in.RefDocsChars > 0:
		base := float64(in.RefDocsChars) / 180.0
		base = max(240.0, min(3600.0, base))
		reqMin = int(math.Round(base * 0.75))
		reqMax = int(math.Round(base * 1.30))
	default:
		// Goal-only / skipped_beginner rough baseline (10-20 hours).
		reqMin = 600
		reqMax = 1200
	}

	reqMin = max(120, roundTo15(reqMin))
	reqMax = max(reqMin, roundTo15(reqMax))
	expected := (reqMin + reqMax) / 2

	out.RequiredMinutesMin = reqMin
	out.RequiredMinutesMax = reqMax

	weeklyCap := daily * daysPerWk
	out.EstimatedWeeksMin = max(1, int(math.Ceil(float64(reqMin)/float64(weeklyCap))))
	out.EstimatedWeeksMax = max(out.EstimatedWeeksMin, int(math.Ceil(float64(reqMax)/float64(weeklyCap))))

	rawSessionsNeeded := max(1, int(math.Ceil(float64(expected)/float64(daily))))
	recCalSpan := CalendarSpanForSessions(rawSessionsNeeded, daysPerWk)
	recDate := in.Today.AddDate(0, 0, recCalSpan)
	out.RecommendedTargetDate = &recDate

	if in.TargetDate == nil {
		out.Status = FeasibilityOpenEnded
		out.SuggestedScopeMode = ScopeFull
		out.CoveragePercent = 100
		out.EstimatedSessions = clampInt(rawSessionsNeeded, 4, MaxSteps)
		return out
	}

	calDays := calendarDaysInclusive(in.Today, *in.TargetDate)
	studySessions := max(1, int(math.Floor(float64(calDays)*float64(daysPerWk)/7.0+0.5)))
	if studySessions > calDays {
		studySessions = calDays
	}
	avail := studySessions * daily
	out.AvailableMinutes = &avail

	ratio := float64(expected) / float64(max(1, avail))
	out.CoveragePercent = clampInt(int(math.Round(float64(avail)*100.0/float64(max(1, expected)))), 5, 100)

	switch {
	case ratio <= 0.80:
		out.Status = FeasibilityComfortable
		out.SuggestedScopeMode = ScopeFull
		out.EstimatedSessions = clampInt(rawSessionsNeeded, 4, MaxSteps)
	case ratio <= 1.15:
		out.Status = FeasibilityRealistic
		out.SuggestedScopeMode = ScopeFull
		out.EstimatedSessions = clampInt(studySessions, 4, MaxSteps)
	case ratio <= 1.60:
		out.Status = FeasibilityTight
		out.SuggestedScopeMode = ScopeOverview
		out.EstimatedSessions = clampInt(studySessions, 4, MaxSteps)
	default:
		out.Status = FeasibilityUnrealistic
		out.SuggestedScopeMode = ScopeCoreFirst
		out.EstimatedSessions = clampInt(studySessions, 4, MaxSteps)
	}

	recDaily := roundUpTo15(int(math.Ceil(float64(expected) / float64(studySessions))))
	if recDaily >= 15 && recDaily <= 360 {
		out.RecommendedDailyMinutes = &recDaily
	}

	return out
}

// TargetSessionsForScope computes how many sessions the planner should generate given
// the feasibility estimate and the learner's chosen scope mode.
func TargetSessionsForScope(f FeasibilityResult, scopeMode string) int {
	if scopeMode == "" {
		scopeMode = ScopeFull
	}
	expected := (f.RequiredMinutesMin + f.RequiredMinutesMax) / 2
	fullSessions := clampInt(int(math.Ceil(float64(expected)/float64(max(15, f.EffectiveDailyMinutes)))), 4, MaxSteps)

	switch scopeMode {
	case ScopeCoreFirst, ScopeOverview:
		if f.AvailableMinutes != nil && *f.AvailableMinutes > 0 {
			availSessions := max(2, *f.AvailableMinutes/max(15, f.EffectiveDailyMinutes))
			return clampInt(min(availSessions, fullSessions), 4, MaxSteps)
		}
		if scopeMode == ScopeOverview {
			return clampInt(int(math.Round(float64(fullSessions)*0.6)), 4, MaxSteps)
		}
		return clampInt(int(math.Round(float64(fullSessions)*0.7)), 4, MaxSteps)
	case ScopeDeepen:
		if f.AvailableMinutes != nil && *f.AvailableMinutes > 0 {
			availSessions := *f.AvailableMinutes / max(15, f.EffectiveDailyMinutes)
			return clampInt(min(availSessions, int(math.Round(float64(fullSessions)*1.3))), 4, MaxSteps)
		}
		return clampInt(int(math.Round(float64(fullSessions)*1.25)), 4, MaxSteps)
	default: // ScopeFull
		if f.AvailableMinutes != nil && *f.AvailableMinutes > 0 && (f.Status == FeasibilityRealistic || f.Status == FeasibilityTight) {
			availSessions := *f.AvailableMinutes / max(15, f.EffectiveDailyMinutes)
			return clampInt(availSessions, 4, MaxSteps)
		}
		return fullSessions
	}
}

// CalendarSpanForSessions returns the number of calendar days from today until the final
// study session, respecting studyDaysPerWeek (1..7). When studyDaysPerWeek == 7 this is
// identical to sessions - 1.
func CalendarSpanForSessions(sessions, studyDaysPerWeek int) int {
	if sessions <= 1 {
		return 0
	}
	if studyDaysPerWeek < 1 || studyDaysPerWeek > 7 {
		studyDaysPerWeek = DefaultDaysPerWeek
	}
	if studyDaysPerWeek == 7 {
		return sessions - 1
	}
	return int(math.Ceil(float64(sessions-1) * 7.0 / float64(studyDaysPerWeek)))
}

// BatchSpec describes one contiguous AI generation call for large plans (37..96 sessions).
type BatchSpec struct {
	PartIndex     int   // 1-based (1..4)
	TotalParts    int
	PhaseIndices  []int // 1-based roadmap phases assigned to this batch (empty if no roadmap)
	TargetSteps   int
	IsFirst       bool
	IsLast        bool
}

// BuildBatches splits a large plan (> SingleCallStepLimit) into 2..4 contiguous batches
// aligned to roadmap phases when available, so no single call risks 32K output truncation.
func BuildBatches(targetSteps int, phases []roadmap.Phase) []BatchSpec {
	targetSteps = clampInt(targetSteps, 4, MaxSteps)
	if targetSteps <= SingleCallStepLimit {
		var allPhases []int
		for _, p := range phases {
			allPhases = append(allPhases, p.Index)
		}
		return []BatchSpec{{
			PartIndex:    1,
			TotalParts:   1,
			PhaseIndices: allPhases,
			TargetSteps:  targetSteps,
			IsFirst:      true,
			IsLast:       true,
		}}
	}

	numBatches := int(math.Ceil(float64(targetSteps) / float64(MaxStepsPerBatch)))
	if numBatches < 2 {
		numBatches = 2
	}
	if numBatches > MaxPlanBatches {
		numBatches = MaxPlanBatches
	}
	if len(phases) >= 2 && numBatches > len(phases) {
		numBatches = len(phases)
	}

	batches := make([]BatchSpec, numBatches)
	if len(phases) >= 2 {
		// Partition phases contiguously across numBatches, weighted by phase topic count/weeks,
		// using exact DP to minimize the maximum batch weight so every batch gets >= 1 phase.
		n := len(phases)
		weights := make([]int, n)
		pref := make([]int, n+1)
		for i, ph := range phases {
			w := max(1, len(ph.Topics))
			if ph.WeeksMax >= ph.WeeksMin && ph.WeeksMin > 0 {
				w += (ph.WeeksMax - ph.WeeksMin + 1) * 2
			}
			weights[i] = w
			pref[i+1] = pref[i] + w
		}
		totalW := pref[n]

		const inf = int(^uint(0) >> 1)
		dp := make([][]int, numBatches+1)
		split := make([][]int, numBatches+1)
		for b := range numBatches + 1 {
			dp[b] = make([]int, n+1)
			split[b] = make([]int, n+1)
			for i := range n + 1 {
				dp[b][i] = inf
			}
		}
		for i := 1; i <= n; i++ {
			dp[1][i] = pref[i]
			split[1][i] = 0
		}
		for b := 2; b <= numBatches; b++ {
			for i := b; i <= n; i++ {
				for j := b - 1; j < i; j++ {
					cand := max(dp[b-1][j], pref[i]-pref[j])
					if cand < dp[b][i] {
						dp[b][i] = cand
						split[b][i] = j
					}
				}
			}
		}

		perBatchPhases := make([][]int, numBatches)
		perBatchW := make([]int, numBatches)
		end := n
		for b := numBatches; b >= 1; b-- {
			start := split[b][end]
			for i := start; i < end; i++ {
				perBatchPhases[b-1] = append(perBatchPhases[b-1], phases[i].Index)
			}
			perBatchW[b-1] = pref[end] - pref[start]
			end = start
		}

		// Allocate targetSteps proportionally across batches using largest-remainder so
		// sum(TargetSteps) == targetSteps and every batch gets >= 2 steps.
		stepAlloc := make([]int, numBatches)
		remainders := make([]float64, numBatches)
		assigned := 0
		for i := range numBatches {
			exact := float64(targetSteps) * float64(perBatchW[i]) / float64(max(1, totalW))
			fl := int(math.Floor(exact))
			if fl < 2 {
				fl = 2
				remainders[i] = -1
			} else {
				remainders[i] = exact - float64(fl)
			}
			stepAlloc[i] = fl
			assigned += fl
		}
		for assigned < targetSteps {
			best := 0
			for i := 1; i < numBatches; i++ {
				if remainders[i] > remainders[best] {
					best = i
				}
			}
			stepAlloc[best]++
			remainders[best] = -1
			assigned++
		}
		for assigned > targetSteps {
			best := 0
			for i := 1; i < numBatches; i++ {
				if stepAlloc[i] > stepAlloc[best] {
					best = i
				}
			}
			if stepAlloc[best] <= 2 {
				break
			}
			stepAlloc[best]--
			assigned--
		}

		for i := range numBatches {
			batches[i] = BatchSpec{
				PartIndex:    i + 1,
				TotalParts:   numBatches,
				PhaseIndices: perBatchPhases[i],
				TargetSteps:  stepAlloc[i],
				IsFirst:      i == 0,
				IsLast:       i == numBatches-1,
			}
		}
		return batches
	}

	// Non-roadmap large plan: split steps evenly across numBatches.
	base := targetSteps / numBatches
	rem := targetSteps % numBatches
	for i := range numBatches {
		steps := base
		if i < rem {
			steps++
		}
		batches[i] = BatchSpec{
			PartIndex:   i + 1,
			TotalParts:  numBatches,
			TargetSteps: steps,
			IsFirst:     i == 0,
			IsLast:      i == numBatches-1,
		}
	}
	return batches
}

func calendarDaysInclusive(today, target time.Time) int {
	t0 := time.Date(today.Year(), today.Month(), today.Day(), 0, 0, 0, 0, time.UTC)
	t1 := time.Date(target.Year(), target.Month(), target.Day(), 0, 0, 0, 0, time.UTC)
	days := int(t1.Sub(t0).Hours()/24) + 1
	if days < 1 {
		return 1
	}
	return days
}

func roundTo15(m int) int {
	return ((m + 7) / 15) * 15
}

func roundUpTo15(m int) int {
	if m <= 0 {
		return 15
	}
	return ((m + 14) / 15) * 15
}

func clampInt(v, lo, hi int) int {
	if v < lo {
		return lo
	}
	if v > hi {
		return hi
	}
	return v
}

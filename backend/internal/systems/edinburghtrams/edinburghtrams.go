// Package edinburghtrams ports the website's Edinburgh Trams announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package edinburghtrams

import (
	_ "embed"

	"rail-announcements-backend/internal/plan"
	"rail-announcements-backend/internal/systems/shared"
)

//go:embed data/instance.json
var instanceData []byte

//go:embed data/buttons.json
var buttonData []byte

type System struct{ shared.Recorded }

func New() (*System, error) {
	recorded, err := shared.NewRecorded(instanceData, buttonData, map[string]shared.TabFunc{
		"startOfJourney":  shared.Tab(startOfJourney),
		"departingStop":   shared.Tab(departingStop),
		"approachingStop": shared.Tab(approachingStop),
		"atStop":          shared.Tab(atStop),
		"disruption":      shared.Tab(disruption),
	})
	return &System{recorded}, err
}

type startOfJourneyOptions struct {
	Welcome     string `json:"welcome"`
	Destination string `json:"destination"`
}

func startOfJourney(o startOfJourneyOptions) ([]plan.Clip, error) {
	clips := plan.IDs("messages.this-tram-is-for")
	if o.Welcome != "" {
		clips = []plan.Clip{{ID: o.Welcome}, shared.Sentence("messages.this-tram-is-for")}
	}
	return append(clips, plan.Clip{ID: "stops." + o.Destination}), nil
}

type departingStopOptions struct {
	Destination string `json:"destination"`
	NextStop    string `json:"nextStop"`
	Connection  string `json:"connection"`
}

func departingStop(o departingStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs("messages.this-tram-is-for", "stops."+o.Destination)
	clips = append(clips, shared.Sentence("messages.next-stop"), plan.Clip{ID: "stops." + o.NextStop})
	return append(clips, shared.OptionalSentence(o.Connection)...), nil
}

type approachingStopOptions struct {
	Stop       string `json:"stop"`
	Connection string `json:"connection"`
	IsTerminus bool   `json:"isTerminus"`
}

func approachingStop(o approachingStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs("messages.next-stop", "stops."+o.Stop)
	clips = append(clips, shared.OptionalSentence(o.Connection)...)
	if o.IsTerminus {
		clips = append(clips, shared.Sentence("messages.approaching-terminus"))
	}
	return clips, nil
}

type atStopOptions struct {
	Stop        string `json:"stop"`
	IsTerminus  bool   `json:"isTerminus"`
	Destination string `json:"destination"`
}

func atStop(o atStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs("stops." + o.Stop)
	if o.IsTerminus {
		return append(clips, shared.Sentence("messages.this-tram-terminates-here"), shared.Sentence("messages.please-leave-the-tram")), nil
	}
	return append(clips, shared.Sentence("messages.this-tram-is-for"), plan.Clip{ID: "stops." + o.Destination}), nil
}

type disruptionOptions struct {
	Disruption   string `json:"disruption"`
	TerminatesAt string `json:"terminatesAt"`
}

// disruption plays one clip, which is the option's value. Terminating early
// was recorded once for each place.
func disruption(o disruptionOptions) ([]plan.Clip, error) {
	if o.Disruption == "terminating early" {
		return plan.IDs("messages.terminate-at-" + o.TerminatesAt), nil
	}
	return plan.IDs(o.Disruption), nil
}

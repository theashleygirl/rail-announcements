// Package beenetworkbus ports the website's Bee Network bus announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package beenetworkbus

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
	})
	return &System{recorded}, err
}

type startOfJourneyOptions struct {
	Route       string `json:"route"`
	Destination string `json:"destination"`
}

func startOfJourney(o startOfJourneyOptions) ([]plan.Clip, error) {
	return plan.IDs("messages.this-is-a", "routes."+o.Route, "messages.service-to", "stops."+o.Destination), nil
}

type departingStopOptions struct {
	Route           string `json:"route"`
	Destination     string `json:"destination"`
	NextStopWording string `json:"nextStopWording"`
	NextStop        string `json:"nextStop"`
}

func departingStop(o departingStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs("messages.this-is-a", "routes."+o.Route, "messages.service-to", "stops."+o.Destination)
	return append(clips, shared.Sentence(o.NextStopWording), plan.Clip{ID: "stops." + o.NextStop}), nil
}

type approachingStopOptions struct {
	Wording     string `json:"wording"`
	Stop        string `json:"stop"`
	IsTerminus  bool   `json:"isTerminus"`
	Interchange string `json:"interchange"`
}

func approachingStop(o approachingStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs(o.Wording, "stops."+o.Stop)
	if o.IsTerminus {
		clips = append(clips, plan.Clip{ID: "messages.where-this-service-terminates"})
	}
	clips = append(clips, shared.OptionalSentence(o.Interchange)...)
	if o.IsTerminus {
		clips = append(clips,
			shared.Sentence("messages.please-make-sure-you-take-all-your-belongings-with-you"),
			shared.Sentence("messages.thank-you-for-travelling-on-the-bee-network"),
		)
	}
	return clips, nil
}

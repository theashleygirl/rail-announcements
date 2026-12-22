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
		"nextStop": shared.Tab(nextStop),
		"atStop":   shared.Tab(atStop),
	})
	return &System{recorded}, err
}

type nextStopOptions struct {
	Stop       string `json:"stop"`
	Connection string `json:"connection"`
	IsTerminus bool   `json:"isTerminus"`
}

func nextStop(o nextStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs("messages.next-stop", "stops."+o.Stop)
	if o.Connection != "" {
		clips = append(clips, shared.Sentence(o.Connection))
	}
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

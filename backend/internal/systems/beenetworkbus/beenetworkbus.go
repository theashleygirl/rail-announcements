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
		"nextStop": shared.Tab(nextStop),
		"service":  shared.Tab(service),
	})
	return &System{recorded}, err
}

type nextStopOptions struct {
	Stop        string `json:"stop"`
	IsDiverted  bool   `json:"isDiverted"`
	IsTerminus  bool   `json:"isTerminus"`
	Interchange string `json:"interchange"`
}

func nextStop(o nextStopOptions) ([]plan.Clip, error) {
	intro := "messages.the-next-stop-is"
	if o.IsDiverted {
		intro = "messages.diversion-and-next-stop"
	}
	clips := plan.IDs(intro, "stops."+o.Stop)
	if o.IsTerminus {
		clips = append(clips, plan.Clip{ID: "messages.where-this-service-terminates"})
	}
	if o.Interchange != "" {
		clips = append(clips, shared.Sentence(o.Interchange))
	}
	if o.IsTerminus {
		clips = append(clips,
			shared.Sentence("messages.please-make-sure-you-take-all-your-belongings-with-you"),
			shared.Sentence("messages.thank-you-for-travelling-on-the-bee-network"),
		)
	}
	return clips, nil
}

type serviceOptions struct {
	Route       string `json:"route"`
	Destination string `json:"destination"`
}

func service(o serviceOptions) ([]plan.Clip, error) {
	return plan.IDs("messages.this-is-a", "routes."+o.Route, "messages.service-to", "stops."+o.Destination), nil
}

// Package manchestermetrolink ports the website's Manchester Metrolink announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package manchestermetrolink

import (
	_ "embed"

	"rail-announcements-backend/internal/plan"
	"rail-announcements-backend/internal/systems/shared"
)

//go:embed data/instance.json
var instanceData []byte

//go:embed data/buttons.json
var buttonData []byte

type System struct {
	shared.Recorded
	clips map[string]bool
}

func New() (*System, error) {
	clips, err := shared.ClipSet(instanceData)
	if err != nil {
		return nil, err
	}
	s := &System{clips: clips}
	s.Recorded, err = shared.NewRecorded(instanceData, buttonData, map[string]shared.TabFunc{
		"startOfJourney":  shared.Tab(s.startOfJourney),
		"departingStop":   shared.Tab(s.departingStop),
		"approachingStop": shared.Tab(approachingStop),
		"atStop":          shared.Tab(atStop),
	})
	return s, err
}

// serviceTo plays the whole recording of a common route, and joins the plain
// destination and the "via" recordings for the rest.
func (s *System) serviceTo(destination, via string) []plan.Clip {
	prefix := via
	if prefix == "" {
		prefix = "D"
	}
	if whole := "m5000." + prefix + destination; s.clips[whole] {
		return plan.IDs(whole)
	}
	return plan.IDs("m5000.D"+destination, "m5000."+via+"VIA")
}

type startOfJourneyOptions struct {
	Destination string `json:"destination"`
	Via         string `json:"via"`
}

func (s *System) startOfJourney(o startOfJourneyOptions) ([]plan.Clip, error) {
	return s.serviceTo(o.Destination, o.Via), nil
}

type departingStopOptions struct {
	Destination string `json:"destination"`
	Via         string `json:"via"`
	NextStop    string `json:"nextStop"`
	Note        string `json:"note"`
}

func (s *System) departingStop(o departingStopOptions) ([]plan.Clip, error) {
	clips := append(s.serviceTo(o.Destination, o.Via), shared.Sentence("m5000."+o.NextStop))
	if o.Note != "" {
		clips = append(clips, plan.Clip{ID: "m5000." + o.Note})
	}
	return clips, nil
}

type approachingStopOptions struct {
	Stop string `json:"stop"`
	Note string `json:"note"`
}

func approachingStop(o approachingStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs("m5000." + o.Stop)
	if o.Note != "" {
		clips = append(clips, plan.Clip{ID: "m5000." + o.Note})
	}
	return clips, nil
}

type atStopOptions struct {
	Stop string `json:"stop"`
}

func atStop(o atStopOptions) ([]plan.Clip, error) {
	return plan.IDs("m5000.T" + o.Stop), nil
}

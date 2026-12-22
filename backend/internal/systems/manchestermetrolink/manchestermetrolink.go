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
		"nextStop": shared.Tab(nextStop),
		"service":  shared.Tab(s.service),
		"terminus": shared.Tab(terminus),
	})
	return s, err
}

type nextStopOptions struct {
	Stop string `json:"stop"`
	Note string `json:"note"`
}

func nextStop(o nextStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs("m5000." + o.Stop)
	if o.Note != "" {
		clips = append(clips, plan.Clip{ID: "m5000." + o.Note})
	}
	return clips, nil
}

type serviceOptions struct {
	Destination string `json:"destination"`
	Via         string `json:"via"`
}

// service plays the whole recording of a common route, and joins the plain
// destination and the "via" recordings for the rest.
func (s *System) service(o serviceOptions) ([]plan.Clip, error) {
	via := o.Via
	if via == "" {
		via = "D"
	}
	if whole := "m5000." + via + o.Destination; s.clips[whole] {
		return plan.IDs(whole), nil
	}
	return plan.IDs("m5000.D"+o.Destination, "m5000."+o.Via+"VIA"), nil
}

type terminusOptions struct {
	Stop string `json:"stop"`
}

func terminus(o terminusOptions) ([]plan.Clip, error) {
	return plan.IDs("m5000.T" + o.Stop), nil
}

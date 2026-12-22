// Package nottinghamtrams ports the website's Nottingham tram announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package nottinghamtrams

import (
	_ "embed"
	"errors"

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
		"stops": shared.Tab(s.stop),
	})
	return s, err
}

type stopOptions struct {
	Announcer string `json:"announcer"`
	Phrase    string `json:"phrase"`
	Stop      string `json:"stop"`
}

// stop plays one whole recording. Only some stops were recorded as the last.
func (s *System) stop(o stopOptions) ([]plan.Clip, error) {
	clip := o.Announcer + "." + o.Phrase + "." + o.Stop
	if !s.clips[clip] {
		return nil, errors.New("This announcer didn't record this stop as the last stop.")
	}
	return plan.IDs(clip), nil
}

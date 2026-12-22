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
		"startOfJourney":  shared.Tab(s.startOfJourney),
		"departingStop":   shared.Tab(s.departingStop),
		"approachingStop": shared.Tab(s.approachingStop),
		"atStop":          shared.Tab(s.atStop),
	})
	return s, err
}

// sentences plays whole recordings, one for each sentence. Only some stops
// were recorded as the last stop, or with their connections, so it refuses the
// rest with the message the website alerts.
func (s *System) sentences(first string, rest ...string) ([]plan.Clip, error) {
	clips := plan.IDs(first)
	for _, id := range rest {
		clips = append(clips, shared.Sentence(id))
	}
	for _, clip := range clips {
		if !s.clips[clip.ID] {
			return nil, errors.New("This announcer didn't record this wording for this stop. Try another next stop wording.")
		}
	}
	return clips, nil
}

type startOfJourneyOptions struct {
	Announcer   string `json:"announcer"`
	Destination string `json:"destination"`
}

func (s *System) startOfJourney(o startOfJourneyOptions) ([]plan.Clip, error) {
	return s.sentences(o.Announcer + ".this-tram-is-for." + o.Destination)
}

type departingStopOptions struct {
	Announcer   string `json:"announcer"`
	Destination string `json:"destination"`
	Wording     string `json:"wording"`
	NextStop    string `json:"nextStop"`
}

func (s *System) departingStop(o departingStopOptions) ([]plan.Clip, error) {
	return s.sentences(o.Announcer+".this-tram-is-for."+o.Destination, o.Announcer+"."+o.Wording+"."+o.NextStop)
}

type approachingStopOptions struct {
	Announcer string `json:"announcer"`
	Wording   string `json:"wording"`
	Stop      string `json:"stop"`
}

func (s *System) approachingStop(o approachingStopOptions) ([]plan.Clip, error) {
	return s.sentences(o.Announcer + "." + o.Wording + "." + o.Stop)
}

type atStopOptions struct {
	Announcer   string `json:"announcer"`
	Stop        string `json:"stop"`
	Destination string `json:"destination"`
}

func (s *System) atStop(o atStopOptions) ([]plan.Clip, error) {
	return s.sentences(o.Announcer+".this-is."+o.Stop, o.Announcer+".this-tram-is-for."+o.Destination)
}

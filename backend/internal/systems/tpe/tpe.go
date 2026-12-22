// Package tpe ports the website's TransPennine Express on-train announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package tpe

import (
	_ "embed"
	"encoding/json"
	"fmt"

	"rail-announcements-backend/internal/plan"
	"rail-announcements-backend/internal/systems/shared"
)

//go:embed data/instance.json
var instanceData []byte

//go:embed data/buttons.json
var buttonData []byte

// stationClips are a station's recordings for the middle and end of a sentence.
type stationClips struct {
	Mid string `json:"mid"`
	End string `json:"end"`
}

type System struct {
	shared.Recorded
	stations map[string]stationClips
}

func New() (*System, error) {
	var data struct {
		Stations map[string]stationClips `json:"Stations"`
	}
	if err := json.Unmarshal(instanceData, &data); err != nil {
		return nil, fmt.Errorf("instance data: %w", err)
	}
	s := &System{stations: data.Stations}
	var err error
	s.Recorded, err = shared.NewRecorded(instanceData, buttonData, map[string]shared.TabFunc{
		"startOfJourney": shared.Tab(s.startOfJourney),
		"station":        shared.Tab(s.station),
		"disruption":     shared.Tab(s.disruption),
	})
	return s, err
}

func (s *System) clipsFor(station string) (stationClips, error) {
	clips, ok := s.stations[station]
	if !ok {
		return stationClips{}, fmt.Errorf("unknown station %q", station)
	}
	return clips, nil
}

type startOfJourneyOptions struct {
	Wording      string                `json:"wording"`
	TerminatesAt string                `json:"terminatesAt"`
	CallingAt    []shared.CallingPoint `json:"callingAt"`
}

func (s *System) startOfJourney(o startOfJourneyOptions) ([]plan.Clip, error) {
	terminus, err := s.clipsFor(o.TerminatesAt)
	if err != nil {
		return nil, err
	}
	clips := plan.IDs(o.Wording, terminus.End)
	if len(o.CallingAt) == 0 {
		return clips, nil
	}

	stops := make([]plan.Clip, 0, len(o.CallingAt)+1)
	for _, stop := range o.CallingAt {
		station, err := s.clipsFor(stop.CRS)
		if err != nil {
			return nil, err
		}
		stops = append(stops, plan.Clip{ID: station.Mid})
	}
	stops = append(stops, plan.Clip{ID: terminus.End})

	// "Calling at …", joined by "and"
	clips = append(clips, shared.Sentence("3087"))
	return append(clips, plan.Pluralise(stops, plan.PluraliseOptions{AndID: "3077"})...), nil
}

type stationOptions struct {
	Wording    string `json:"wording"`
	Station    string `json:"station"`
	IsTerminus bool   `json:"isTerminus"`
	Doors      string `json:"doors"`
	Care       string `json:"care"`
}

func (s *System) station(o stationOptions) ([]plan.Clip, error) {
	station, err := s.clipsFor(o.Station)
	if err != nil {
		return nil, err
	}
	clips := plan.IDs(o.Wording, station.End)
	if o.IsTerminus {
		// "… where this service terminates"
		clips = plan.IDs(o.Wording, station.Mid, "3018")
	}
	for _, extra := range []string{o.Doors, o.Care} {
		if extra != "" {
			clips = append(clips, shared.Sentence(extra))
		}
	}
	// "If you're leaving the train, take a moment to check…"
	clips = append(clips, shared.Sentence("3056"))
	if o.IsTerminus {
		// "Thank you for travelling with TransPennine Express"
		clips = append(clips, shared.Sentence("3061"))
	}
	return clips, nil
}

type disruptionOptions struct {
	Disruption string `json:"disruption"`
	Station    string `json:"station"`
	Reason     string `json:"reason"`
}

func (s *System) disruption(o disruptionOptions) ([]plan.Clip, error) {
	reason := plan.Clip{ID: o.Reason}
	if o.Disruption == "delayed" {
		// "We are sorry that your journey has been delayed…", "The delay was due to …"
		return []plan.Clip{{ID: "4189"}, shared.Sentence("4090"), reason}, nil
	}
	station, err := s.clipsFor(o.Station)
	if err != nil {
		return nil, err
	}
	// "This service will now terminate at …", "This was due to …"
	return []plan.Clip{{ID: "3107"}, {ID: station.End}, shared.Sentence("4091"), reason}, nil
}

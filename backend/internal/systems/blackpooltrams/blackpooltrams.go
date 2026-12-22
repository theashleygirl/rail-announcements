// Package blackpooltrams ports the website's Blackpool tram announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package blackpooltrams

import (
	_ "embed"
	"encoding/json"
	"errors"
	"fmt"

	"rail-announcements-backend/internal/plan"
	"rail-announcements-backend/internal/systems/shared"
)

//go:embed data/instance.json
var instanceData []byte

//go:embed data/buttons.json
var buttonData []byte

// wording is the website's WORDING: each announcer recorded different phrases.
type wording struct{ nextStop, terminus, destination, doors string }

var wordings = map[string]wording{
	"andy": {
		nextStop:    "andy.messages.next-stop",
		terminus:    "andy.messages.where-this-service-ends",
		destination: "andy.messages.this-tram-is-for",
		doors:       "andy.messages.mind-the-doors",
	},
	"bryan": {
		nextStop:    "bryan.messages.the-next-stop-is",
		terminus:    "bryan.messages.where-this-service-will-terminate",
		destination: "bryan.messages.this-service-terminates-at",
		doors:       "bryan.messages.stand-clear-of-the-doors-hold-tight-please",
	},
}

type System struct {
	shared.Recorded
	bryanStops map[string]bool
}

func New() (*System, error) {
	var data struct {
		BryanStops []string `json:"BryanStops"`
	}
	if err := json.Unmarshal(instanceData, &data); err != nil {
		return nil, fmt.Errorf("instance data: %w", err)
	}
	s := &System{bryanStops: shared.Set(data.BryanStops)}
	var err error
	s.Recorded, err = shared.NewRecorded(instanceData, buttonData, map[string]shared.TabFunc{
		"startOfJourney":  shared.Tab(s.startOfJourney),
		"departingStop":   shared.Tab(s.departingStop),
		"approachingStop": shared.Tab(s.approachingStop),
		"atStop":          shared.Tab(atStop),
	})
	return s, err
}

// wordingFor refuses a stop the announcer didn't record, with the message the
// website alerts.
func (s *System) wordingFor(voice, stop string) (wording, error) {
	words, ok := wordings[voice]
	if !ok {
		return wording{}, fmt.Errorf("unknown voice %q", voice)
	}
	if voice == "bryan" && !s.bryanStops[stop] {
		return wording{}, errors.New("Bryan Lindop didn't record this stop. Choose Andy Mitchell to hear it.")
	}
	return words, nil
}

type startOfJourneyOptions struct {
	Voice       string `json:"voice"`
	Destination string `json:"destination"`
	DoorWarning bool   `json:"doorWarning"`
}

func (s *System) startOfJourney(o startOfJourneyOptions) ([]plan.Clip, error) {
	words, err := s.wordingFor(o.Voice, o.Destination)
	if err != nil {
		return nil, err
	}
	clips := plan.IDs(words.destination, o.Voice+".stops."+o.Destination)
	if o.DoorWarning {
		clips = append(clips, shared.Sentence(words.doors))
	}
	return clips, nil
}

type departingStopOptions struct {
	Voice       string `json:"voice"`
	DoorWarning bool   `json:"doorWarning"`
	Destination string `json:"destination"`
	NextStop    string `json:"nextStop"`
}

func (s *System) departingStop(o departingStopOptions) ([]plan.Clip, error) {
	words, err := s.wordingFor(o.Voice, o.Destination)
	if err != nil {
		return nil, err
	}
	if _, err := s.wordingFor(o.Voice, o.NextStop); err != nil {
		return nil, err
	}
	clips := plan.IDs(words.destination)
	if o.DoorWarning {
		clips = []plan.Clip{{ID: words.doors}, shared.Sentence(words.destination)}
	}
	return append(clips,
		plan.Clip{ID: o.Voice + ".stops." + o.Destination},
		shared.Sentence(words.nextStop),
		plan.Clip{ID: o.Voice + ".stops." + o.NextStop},
	), nil
}

type approachingStopOptions struct {
	Voice      string `json:"voice"`
	Stop       string `json:"stop"`
	IsTerminus bool   `json:"isTerminus"`
}

func (s *System) approachingStop(o approachingStopOptions) ([]plan.Clip, error) {
	words, err := s.wordingFor(o.Voice, o.Stop)
	if err != nil {
		return nil, err
	}
	clips := plan.IDs(words.nextStop, o.Voice+".stops."+o.Stop)
	if o.IsTerminus {
		clips = append(clips, plan.Clip{ID: words.terminus})
	}
	return clips, nil
}

type atStopOptions struct {
	Stop       string `json:"stop"`
	IsTerminus bool   `json:"isTerminus"`
}

func atStop(o atStopOptions) ([]plan.Clip, error) {
	clips := plan.IDs("bryan.messages.this-is", "bryan.stops."+o.Stop)
	if o.IsTerminus {
		clips = append(clips, shared.Sentence("bryan.messages.this-service-terminates-here"), shared.Sentence("bryan.messages.sa1"))
	}
	return clips, nil
}

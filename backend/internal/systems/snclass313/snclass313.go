// Package snclass313 ports the website's Southern Class 313 on-train announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package snclass313

import (
	_ "embed"

	"rail-announcements-backend/internal/plan"
	"rail-announcements-backend/internal/systems/shared"
)

//go:embed data/instance.json
var instanceData []byte

//go:embed data/buttons.json
var buttonData []byte

const finalDestination = "phrases.our-final-destination-thank-you-for-travelling-with-southern"

type System struct {
	shared.Recorded
	stations shared.Pitches
}

func New() (*System, error) {
	stations, err := shared.ParsePitches(instanceData)
	if err != nil {
		return nil, err
	}
	s := &System{stations: stations}
	s.Recorded, err = shared.NewRecorded(instanceData, buttonData, map[string]shared.TabFunc{
		"startOfJourney":     shared.Tab(s.startOfJourney),
		"departingStation":   shared.Tab(s.departingStation),
		"approachingStation": shared.Tab(s.approachingStation),
		"atStation":          shared.Tab(s.atStation),
	})
	return s, err
}

type startOfJourneyOptions struct {
	Wording      string                `json:"wording"`
	TerminatesAt string                `json:"terminatesAtCode"`
	CallingAt    []shared.CallingPoint `json:"callingAtCodes"`
}

// startOfJourney uses high names mid-sentence, and low ones to end it.
func (s *System) startOfJourney(o startOfJourneyOptions) ([]plan.Clip, error) {
	if err := s.stations.Validate(o.TerminatesAt, "low"); err != nil {
		return nil, err
	}
	terminus := plan.Clip{ID: "stations.low." + o.TerminatesAt}
	clips := []plan.Clip{{ID: o.Wording}, terminus}
	if len(o.CallingAt) == 0 {
		return clips, nil
	}

	stops := make([]plan.Clip, 0, len(o.CallingAt)+1)
	for _, stop := range o.CallingAt {
		if err := s.stations.Validate(stop.CRS, "high"); err != nil {
			return nil, err
		}
		stops = append(stops, plan.Clip{ID: "stations.high." + stop.CRS})
	}
	stops = append(stops, terminus)

	clips = append(clips, shared.Sentence("phrases.calling-at"))
	return append(clips, plan.Pluralise(stops, plan.PluraliseOptions{AndID: "phrases.and"})...), nil
}

type departingStationOptions struct {
	DoorWarning  string `json:"doorWarning"`
	Wording      string `json:"wording"`
	TerminatesAt string `json:"terminatesAtCode"`
	NextStation  string `json:"nextStationCode"`
}

func (s *System) departingStation(o departingStationOptions) ([]plan.Clip, error) {
	for _, crs := range []string{o.TerminatesAt, o.NextStation} {
		if err := s.stations.Validate(crs, "low"); err != nil {
			return nil, err
		}
	}
	clips := plan.IDs(o.Wording, "stations.low."+o.TerminatesAt)
	clips = append(clips, shared.Sentence("phrases.the-next-station-is"), plan.Clip{ID: "stations.low." + o.NextStation})
	return append(clips, shared.OptionalSentence(o.DoorWarning)...), nil
}

type approachingStationOptions struct {
	Wording     string `json:"wording"`
	Station     string `json:"stationCode"`
	IsFinalStop bool   `json:"isFinalStop"`
	MindTheGap  bool   `json:"mindTheGap"`
}

func (s *System) approachingStation(o approachingStationOptions) ([]plan.Clip, error) {
	pitch := "low"
	if o.IsFinalStop {
		pitch = "high"
	}
	if err := s.stations.Validate(o.Station, pitch); err != nil {
		return nil, err
	}
	clips := plan.IDs(o.Wording, "stations."+pitch+"."+o.Station)
	if o.IsFinalStop {
		clips = append(clips, plan.Clip{ID: finalDestination})
	}
	if o.MindTheGap {
		clips = append(clips, shared.Sentence("phrases.please-mind-the-gap-between-the-platform-and-the-train"))
	}
	return clips, nil
}

type atStationOptions struct {
	Station      string `json:"stationCode"`
	IsFinalStop  bool   `json:"isFinalStop"`
	Wording      string `json:"wording"`
	TerminatesAt string `json:"terminatesAtCode"`
}

func (s *System) atStation(o atStationOptions) ([]plan.Clip, error) {
	if o.IsFinalStop {
		if err := s.stations.Validate(o.Station, "high"); err != nil {
			return nil, err
		}
		return plan.IDs("phrases.this-is", "stations.high."+o.Station, finalDestination), nil
	}
	for _, crs := range []string{o.Station, o.TerminatesAt} {
		if err := s.stations.Validate(crs, "low"); err != nil {
			return nil, err
		}
	}
	clips := plan.IDs("phrases.this-is", "stations.low."+o.Station)
	return append(clips, shared.Sentence(o.Wording), plan.Clip{ID: "stations.low." + o.TerminatesAt}), nil
}

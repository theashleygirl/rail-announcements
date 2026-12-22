// Package tpe ports the website's TransPennine Express on-train announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package tpe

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

// stationClips are a station's recordings for the middle and end of a sentence.
type stationClips struct {
	Mid string `json:"mid"`
	End string `json:"end"`
}

// portionClips are the recordings of a part of the train, one for each dividing
// announcement. Not every part was recorded for each of them.
type portionClips struct {
	Travel string `json:"travel"`
	Move   string `json:"move"`
	Calls  string `json:"calls"`
}

type System struct {
	shared.Recorded
	stations map[string]stationClips
	portions map[string]portionClips
}

func New() (*System, error) {
	var data struct {
		Stations map[string]stationClips `json:"Stations"`
		Portions map[string]portionClips `json:"Portions"`
	}
	if err := json.Unmarshal(instanceData, &data); err != nil {
		return nil, fmt.Errorf("instance data: %w", err)
	}
	s := &System{stations: data.Stations, portions: data.Portions}
	var err error
	s.Recorded, err = shared.NewRecorded(instanceData, buttonData, map[string]shared.TabFunc{
		"startOfJourney":     shared.Tab(s.startOfJourney),
		"departingStation":   shared.Tab(s.departingStation),
		"approachingStation": shared.Tab(s.approachingStation),
		"atStation":          shared.Tab(s.atStation),
		"dividingTrain":      shared.Tab(s.dividingTrain),
		"disruption":         shared.Tab(s.disruption),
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

type departingStationOptions struct {
	Wording         string `json:"wording"`
	TerminatesAt    string `json:"terminatesAt"`
	NextStopWording string `json:"nextStopWording"`
	NextStation     string `json:"nextStation"`
}

func (s *System) departingStation(o departingStationOptions) ([]plan.Clip, error) {
	terminus, err := s.clipsFor(o.TerminatesAt)
	if err != nil {
		return nil, err
	}
	next, err := s.clipsFor(o.NextStation)
	if err != nil {
		return nil, err
	}
	clips := plan.IDs(o.Wording, terminus.End)
	return append(clips, shared.Sentence(o.NextStopWording), plan.Clip{ID: next.End}), nil
}

type approachingStationOptions struct {
	Wording    string `json:"wording"`
	Station    string `json:"station"`
	IsTerminus bool   `json:"isTerminus"`
	Doors      string `json:"doors"`
	Care       string `json:"care"`
}

func (s *System) approachingStation(o approachingStationOptions) ([]plan.Clip, error) {
	station, err := s.clipsFor(o.Station)
	if err != nil {
		return nil, err
	}
	clips := plan.IDs(o.Wording, station.End)
	if o.IsTerminus {
		// "… where this service terminates"
		clips = plan.IDs(o.Wording, station.Mid, "3018")
	}
	clips = append(clips, shared.OptionalSentence(o.Doors)...)
	clips = append(clips, shared.OptionalSentence(o.Care)...)
	if o.IsTerminus {
		// "Before leaving the train, take a moment to check…", then "Thank you for travelling with TransPennine Express"
		return append(clips, shared.Sentence("3055"), shared.Sentence("3061")), nil
	}
	// "If you're leaving the train, take a moment to check…"
	return append(clips, shared.Sentence("3056")), nil
}

type atStationOptions struct {
	Station      string `json:"station"`
	IsTerminus   bool   `json:"isTerminus"`
	Wording      string `json:"wording"`
	TerminatesAt string `json:"terminatesAt"`
}

func (s *System) atStation(o atStationOptions) ([]plan.Clip, error) {
	station, err := s.clipsFor(o.Station)
	if err != nil {
		return nil, err
	}
	if o.IsTerminus {
		// "This is … where this service terminates", then belongings and thanks.
		return append(plan.IDs("3019", station.Mid, "3018"), shared.Sentence("3055"), shared.Sentence("3061")), nil
	}
	terminus, err := s.clipsFor(o.TerminatesAt)
	if err != nil {
		return nil, err
	}
	return append(plan.IDs("3019", station.End), shared.Sentence(o.Wording), plan.Clip{ID: terminus.End}), nil
}

type dividingTrainOptions struct {
	Announcement string `json:"announcement"`
	DividesAt    string `json:"dividesAt"`
	Wording      string `json:"wording"`
	Station      string `json:"station"`
	Portion      string `json:"portion"`
}

var errPortion = errors.New("This announcement wasn't recorded for this part of the train. Try another part.")

func (s *System) dividingTrain(o dividingTrainOptions) ([]plan.Clip, error) {
	station, err := s.clipsFor(o.Station)
	if err != nil {
		return nil, err
	}
	divides, err := s.clipsFor(o.DividesAt)
	if err != nil {
		return nil, err
	}

	var clips []plan.Clip
	var coaches string
	portion := s.portions[o.Portion]
	switch o.Announcement {
	case "calls":
		// "The … coaches of the train will call at stations to …"
		if portion.Calls == "" {
			return nil, errPortion
		}
		return plan.IDs(portion.Calls, station.End), nil
	case "travel":
		// "On arrival at …", "the train will divide", then "should travel in the …"
		clips, coaches = plan.IDs("3036", divides.Mid, "3037"), portion.Travel
	case "move":
		// "This is …", "where this train will divide", then "should alight here and move to the …"
		clips, coaches = plan.IDs("3019", divides.Mid, "3026"), portion.Move
	default:
		return nil, fmt.Errorf("unknown dividing announcement %q", o.Announcement)
	}
	if coaches == "" {
		return nil, errPortion
	}
	// "Any customers for …"
	return append(clips, shared.Sentence(o.Wording), plan.Clip{ID: station.Mid}, plan.Clip{ID: coaches}), nil
}

type disruptionOptions struct {
	Disruption   string `json:"disruption"`
	Compensation string `json:"compensation"`
	Station      string `json:"station"`
	Reason       string `json:"reason"`
}

func (s *System) disruption(o disruptionOptions) ([]plan.Clip, error) {
	reason := plan.Clip{ID: o.Reason}
	if o.Disruption == "delayed" {
		// "We are sorry that your journey has been delayed…", "The delay was due to …"
		return []plan.Clip{{ID: o.Compensation}, shared.Sentence("4190"), reason}, nil
	}
	station, err := s.clipsFor(o.Station)
	if err != nil {
		return nil, err
	}
	// "This service will now terminate at …", "This was due to …"
	return []plan.Clip{{ID: "3107"}, {ID: station.End}, shared.Sentence("4191"), reason}, nil
}

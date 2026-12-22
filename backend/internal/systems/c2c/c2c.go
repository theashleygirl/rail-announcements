// Package c2c ports the website's c2c on-train announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package c2c

import (
	_ "embed"
	"fmt"

	"rail-announcements-backend/internal/plan"
	"rail-announcements-backend/internal/systems/shared"
)

//go:embed data/instance.json
var instanceData []byte

//go:embed data/buttons.json
var buttonData []byte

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
		"disruption":         shared.Tab(s.disruption),
	})
	return s, err
}

type startOfJourneyOptions struct {
	TerminatesAt string                `json:"terminatesAtCode"`
	CallingAt    []shared.CallingPoint `json:"callingAtCodes"`
}

func (s *System) startOfJourney(o startOfJourneyOptions) ([]plan.Clip, error) {
	if err := s.stations.Validate(o.TerminatesAt, "high"); err != nil {
		return nil, err
	}
	// "Welcome aboard the c2c rail service to …"
	clips := plan.IDs("ann.503", "stations."+o.TerminatesAt)
	if len(o.CallingAt) == 0 {
		return clips, nil
	}

	stops := make([]plan.Clip, 0, len(o.CallingAt)+1)
	for _, stop := range o.CallingAt {
		if err := s.stations.Validate(stop.CRS, "high"); err != nil {
			return nil, err
		}
		stops = append(stops, plan.Clip{ID: "stations." + stop.CRS})
	}
	stops = append(stops, plan.Clip{ID: "stations." + o.TerminatesAt})

	// "Calling at …"
	clips = append(clips, shared.Sentence("ann.504"))
	return append(clips, plan.Pluralise(stops, plan.PluraliseOptions{AndID: "ann.496"})...), nil
}

type departingStationOptions struct {
	TerminatesAt string `json:"terminatesAtCode"`
	NextStation  string `json:"nextStationCode"`
}

func (s *System) departingStation(o departingStationOptions) ([]plan.Clip, error) {
	for _, crs := range []string{o.TerminatesAt, o.NextStation} {
		if err := s.stations.Validate(crs, "high"); err != nil {
			return nil, err
		}
	}
	// "Welcome aboard the c2c rail service to …", "The next station is …"
	clips := plan.IDs("ann.503", "stations."+o.TerminatesAt)
	return append(clips, shared.Sentence("ann.500"), plan.Clip{ID: "stations." + o.NextStation}), nil
}

type approachingStationOptions struct {
	Wording     string `json:"wording"`
	Station     string `json:"stationCode"`
	IsFinalStop bool   `json:"isFinalStop"`
	ChangeFor   string `json:"changeFor"`
	MindTheGap  bool   `json:"mindTheGap"`
}

func (s *System) approachingStation(o approachingStationOptions) ([]plan.Clip, error) {
	if err := s.stations.Validate(o.Station, "high"); err != nil {
		return nil, err
	}
	clips := plan.IDs(o.Wording, "stations."+o.Station)
	if o.IsFinalStop {
		// "Our final destination"
		clips = append(clips, plan.Clip{ID: "ann.507"})
	}
	if o.ChangeFor != "" {
		// "Please change here for …"
		clips = append(clips, shared.Sentence("ann.250"), plan.Clip{ID: o.ChangeFor})
	}
	if o.MindTheGap {
		clips = append(clips, shared.Sentence("ann.413"))
	}
	if o.IsFinalStop {
		// Belongings, then "thank you for travelling with c2c today".
		clips = append(clips, shared.Sentence("ann.509"), shared.Sentence("ann.508"))
	}
	return clips, nil
}

type atStationOptions struct {
	Wording      string `json:"wording"`
	Station      string `json:"stationCode"`
	IsFinalStop  bool   `json:"isFinalStop"`
	ChangeFor    string `json:"changeFor"`
	TerminatesAt string `json:"terminatesAtCode"`
}

func (s *System) atStation(o atStationOptions) ([]plan.Clip, error) {
	if err := s.stations.Validate(o.Station, "high"); err != nil {
		return nil, err
	}
	if !o.IsFinalStop {
		if err := s.stations.Validate(o.TerminatesAt, "high"); err != nil {
			return nil, err
		}
	}
	clips := plan.IDs(o.Wording, "stations."+o.Station)
	if o.IsFinalStop {
		clips = append(clips, plan.Clip{ID: "ann.507"})
	}
	if o.ChangeFor != "" {
		clips = append(clips, shared.Sentence("ann.250"), plan.Clip{ID: o.ChangeFor})
	}
	if o.IsFinalStop {
		return append(clips, shared.Sentence("ann.509"), shared.Sentence("ann.508")), nil
	}
	// "Welcome aboard the c2c rail service to …"
	return append(clips, shared.Sentence("ann.503"), plan.Clip{ID: "stations." + o.TerminatesAt}), nil
}

type disruptionOptions struct {
	Disruption  string `json:"disruption"`
	MinutesLate string `json:"minutesLate"`
	Station     string `json:"stationCode"`
	Reason      string `json:"reason"`
}

func (s *System) disruption(o disruptionOptions) ([]plan.Clip, error) {
	if err := s.stations.Validate(o.Station, "high"); err != nil {
		return nil, err
	}
	var clips []plan.Clip
	switch o.Disruption {
	case "delayed":
		clips = plan.IDs("ann.A01", "ann.A02")
	case "running late":
		clips = plan.IDs("ann.600", "minutes."+o.MinutesLate, "ann.601")
	case "over an hour late":
		clips = plan.IDs("ann.600", "ann.603")
	case "terminate":
		clips = plan.IDs("ann.A01", "ann.A03", "stations."+o.Station)
	case "not stop":
		clips = plan.IDs("ann.A01", "ann.A04", "stations."+o.Station)
	case "stop additionally":
		clips = plan.IDs("ann.A01", "ann.A07", "stations."+o.Station)
	case "fewer carriages":
		clips = plan.IDs("ann.A01", "ann.A06")
	default:
		return nil, fmt.Errorf("unknown disruption %q", o.Disruption)
	}
	// "Because of …", "We are sorry for delaying your journey"
	return append(clips, plan.Clip{ID: "ann.A08"}, plan.Clip{ID: o.Reason}, shared.Sentence("ann.602")), nil
}

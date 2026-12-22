// Package tyneandwearmetro ports the website's Tyne and Wear Metro announcements. The website is the
// reference: change its TypeScript first, re-export the parity record, then
// port the change here.
package tyneandwearmetro

import (
	_ "embed"
	"errors"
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
	clips map[string]bool
}

func New() (*System, error) {
	clips, err := shared.ClipSet(instanceData)
	if err != nil {
		return nil, err
	}
	s := &System{clips: clips}
	s.Recorded, err = shared.NewRecorded(instanceData, buttonData, map[string]shared.TabFunc{
		"nextTrain":          shared.Tab(s.nextTrain),
		"trainDue":           shared.Tab(s.trainDue),
		"lastTrain":          shared.Tab(s.lastTrain),
		"notStopping":        shared.Tab(s.notStopping),
		"departingStation":   shared.Tab(s.departingStation),
		"approachingStation": shared.Tab(s.approachingStation),
		"disruption":         shared.Tab(s.disruption),
		"replacementBus":     shared.Tab(s.replacementBus),
	})
	return s, err
}

// inVoice puts an announcement in one voice, and refuses it when that voice
// never recorded part of it, with the message the website alerts.
func (s *System) inVoice(voice string, clips []plan.Clip) ([]plan.Clip, error) {
	for i := range clips {
		clips[i].ID = voice + "." + clips[i].ID
		if !s.clips[clips[i].ID] {
			return nil, errors.New("This voice didn't record part of this announcement. Try the other voice.")
		}
	}
	return clips, nil
}

type nextTrainOptions struct {
	Voice       string `json:"voice"`
	Wording     string `json:"wording"`
	Platform    string `json:"platform"`
	Destination string `json:"destination"`
	Via         string `json:"via"`
}

// In every announcement, `_N` is a word's recording for the middle of a
// sentence and `_E` the one for its end.
func (s *System) nextTrain(o nextTrainOptions) ([]plan.Clip, error) {
	clips := plan.IDs(o.Wording+"_1", o.Platform+"_N", o.Wording+"_2")
	if o.Via == "" {
		clips = append(clips, plan.IDs(o.Destination+"_E")...)
	} else {
		clips = append(clips, plan.IDs(o.Destination+"_N", "MTS01_3", o.Via+"_E")...)
	}
	return s.inVoice(o.Voice, clips)
}

type trainDueOptions struct {
	Voice       string `json:"voice"`
	Destination string `json:"destination"`
	Minutes     string `json:"minutes"`
}

func (s *System) trainDue(o trainDueOptions) ([]plan.Clip, error) {
	return s.inVoice(o.Voice, plan.IDs("MTS28_1", o.Destination+"_N", "MTS28_2", o.Minutes+"_N", "MTS28_3"))
}

type lastTrainOptions struct {
	Voice        string `json:"voice"`
	Announcement string `json:"announcement"`
	Destination  string `json:"destination"`
	Minutes      string `json:"minutes"`
	Platform     string `json:"platform"`
}

func (s *System) lastTrain(o lastTrainOptions) ([]plan.Clip, error) {
	var clips []plan.Clip
	switch o.Announcement {
	case "due":
		clips = plan.IDs("MSD02_1", o.Destination+"_N", "MSD02_2", o.Minutes+"_N", "MSD02_3")
	case "at":
		clips = plan.IDs("MTS17_1", o.Destination+"_N", "MTS17_2", o.Platform+"_E")
	case "departed":
		clips = plan.IDs("MTS15_1", o.Destination+"_N", "MTS15_2")
	case "no more":
		clips = plan.IDs("MTS27", o.Platform+"_E")
	default:
		return nil, fmt.Errorf("unknown last train announcement %q", o.Announcement)
	}
	return s.inVoice(o.Voice, clips)
}

// notStoppingAt is "This train will not stop at …", the only one of these
// announcements which names a station. The rest name a platform.
const notStoppingAt = "MTS09"

type notStoppingOptions struct {
	Voice        string `json:"voice"`
	Announcement string `json:"announcement"`
	Platform     string `json:"platform"`
	Station      string `json:"station"`
}

func (s *System) notStopping(o notStoppingOptions) ([]plan.Clip, error) {
	if o.Announcement == notStoppingAt {
		return s.inVoice(o.Voice, plan.IDs(notStoppingAt, o.Station+"_E"))
	}
	return s.inVoice(o.Voice, plan.IDs(o.Announcement+"_1", o.Platform+"_N", o.Announcement+"_2"))
}

type departingStationOptions struct {
	Voice       string `json:"voice"`
	Station     string `json:"station"`
	NextStation string `json:"nextStation"`
}

func (s *System) departingStation(o departingStationOptions) ([]plan.Clip, error) {
	return s.inVoice(o.Voice, []plan.Clip{
		{ID: "MTS26_1"},
		{ID: o.Station + "_E"},
		shared.Sentence("MTS26_2"),
		{ID: o.NextStation + "_E"},
	})
}

type approachingStationOptions struct {
	Voice      string `json:"voice"`
	Station    string `json:"station"`
	Connection string `json:"connection"`
}

func (s *System) approachingStation(o approachingStationOptions) ([]plan.Clip, error) {
	if o.Connection != "" {
		return s.inVoice(o.Voice, plan.IDs("MTS26_2", o.Station+"_N", o.Connection))
	}
	return s.inVoice(o.Voice, plan.IDs("MTS26_2", o.Station+"_E"))
}

type disruptionOptions struct {
	Voice      string `json:"voice"`
	Disruption string `json:"disruption"`
	From       string `json:"from"`
	To         string `json:"to"`
	Reason     string `json:"reason"`
	Apologise  bool   `json:"apologise"`
}

func (s *System) disruption(o disruptionOptions) ([]plan.Clip, error) {
	var clips []plan.Clip
	switch o.Disruption {
	case "stopped":
		clips = plan.IDs("MDD06_1", o.From+"_N", "MDD06_2", o.To+"_N", "MDD06_3", o.Reason+"_E")
	case "suspended":
		clips = plan.IDs("MDD10_1", o.Reason+"_N", "MDD10_2", o.From+"_N", "MDD10_3", o.To+"_E")
	case "delays to":
		clips = plan.IDs("MDD01_1", o.To+"_N", "MDD01_2", o.Reason+"_E")
	case "delays from":
		clips = plan.IDs("MDD02_1", o.From+"_N", "MDD02_2", o.Reason+"_E")
	default:
		return nil, fmt.Errorf("unknown disruption %q", o.Disruption)
	}
	if o.Apologise {
		clips = append(clips, shared.Sentence("MCY09"))
	}
	return s.inVoice(o.Voice, clips)
}

type replacementBusOptions struct {
	Voice string `json:"voice"`
	Route string `json:"route"`
	From  string `json:"from"`
	To    string `json:"to"`
}

func (s *System) replacementBus(o replacementBusOptions) ([]plan.Clip, error) {
	return s.inVoice(o.Voice, plan.IDs("MAB04_1", o.Route+"_N", "MAB04_2", o.From+"_N", "MAB04_3", o.To+"_E"))
}

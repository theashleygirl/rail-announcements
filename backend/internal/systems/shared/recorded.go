package shared

import (
	"encoding/json"
	"fmt"

	"rail-announcements-backend/internal/plan"
)

// SentenceGap is the website's SENTENCE_GAP in clipLibrary.ts: the pause
// before each sentence after the first, in milliseconds.
const SentenceGap = 500

// libraryTab is the tab clipLibraryTab adds to a system: every recording it
// holds, played one at a time.
const libraryTab = "library"

// Sentence is a clip after a pause, for one which starts a new sentence.
func Sentence(id string) plan.Clip { return plan.Clip{ID: id, Delay: SentenceGap} }

// OptionalSentence is the chosen sentence after a pause, or nothing where the
// option's "None" is chosen.
func OptionalSentence(id string) []plan.Clip {
	if id == "" {
		return nil
	}
	return []plan.Clip{Sentence(id)}
}

// TabFunc builds what one tab plays in a state.
type TabFunc func(state json.RawMessage) ([]plan.Clip, error)

// Tab decodes a tab's state before building its clips.
func Tab[Options any](build func(Options) ([]plan.Clip, error)) TabFunc {
	return func(state json.RawMessage) ([]plan.Clip, error) {
		var options Options
		if err := json.Unmarshal(state, &options); err != nil {
			return nil, fmt.Errorf("state: %w", err)
		}
		return build(options)
	}
}

// Recorded is a system made of option tabs, button tabs and the website's "All
// recordings" tab. A port embeds it and supplies only its option tabs.
type Recorded struct {
	id, name, filePrefix string
	buttons              Buttons
	tabs                 map[string]TabFunc
}

// NewRecorded reads a system's exported data/instance.json and
// data/buttons.json.
func NewRecorded(instance, buttons []byte, tabs map[string]TabFunc) (Recorded, error) {
	var data struct {
		ID         string `json:"ID"`
		Name       string `json:"NAME"`
		FilePrefix string `json:"FILE_PREFIX"`
	}
	if err := json.Unmarshal(instance, &data); err != nil {
		return Recorded{}, fmt.Errorf("instance data: %w", err)
	}
	parsed, err := ParseButtons(buttons)
	if err != nil {
		return Recorded{}, err
	}
	tabs[libraryTab] = Tab(func(o struct {
		Clip string `json:"clip"`
	}) ([]plan.Clip, error) {
		return plan.IDs(o.Clip), nil
	})
	return Recorded{id: data.ID, name: data.Name, filePrefix: data.FilePrefix, buttons: parsed, tabs: tabs}, nil
}

func (r Recorded) ID() string         { return r.id }
func (r Recorded) Name() string       { return r.name }
func (r Recorded) FilePrefix() string { return r.filePrefix }

func (r Recorded) Announcements() []string {
	tabs := r.buttons.Tabs()
	for tab := range r.tabs {
		tabs = append(tabs, tab)
	}
	return tabs
}

func (r Recorded) Plan(announcement string, state json.RawMessage) (plan.Plan, error) {
	if r.buttons.Has(announcement) {
		return r.buttons.Plan(announcement, state)
	}
	build, ok := r.tabs[announcement]
	if !ok {
		return plan.Plan{}, fmt.Errorf("unknown announcement %q", announcement)
	}
	clips, err := build(state)
	if err != nil {
		return plan.Plan{}, err
	}
	return plan.Plan{Clips: clips, MissingAudioMode: plan.SkipService}, nil
}

// ClipSet reads the ClipIds field a system exports when its handlers ask
// whether a recording exists.
func ClipSet(instance []byte) (map[string]bool, error) {
	var data struct {
		ClipIDs []string `json:"ClipIds"`
	}
	if err := json.Unmarshal(instance, &data); err != nil {
		return nil, fmt.Errorf("clip IDs: %w", err)
	}
	return Set(data.ClipIDs), nil
}

// Set turns a list into a lookup.
func Set(items []string) map[string]bool {
	set := make(map[string]bool, len(items))
	for _, item := range items {
		set[item] = true
	}
	return set
}

// CallingPoint is the part of the website's CallingAtPoint a simple calling
// list needs.
type CallingPoint struct {
	CRS string `json:"crsCode"`
}

// Pitches are the stations a train system recorded in each pitch, from its
// exported AvailableStationNames.
type Pitches struct {
	high, low map[string]bool
}

func ParsePitches(instance []byte) (Pitches, error) {
	var data struct {
		Stations struct {
			High []string `json:"high"`
			Low  []string `json:"low"`
		} `json:"AvailableStationNames"`
	}
	if err := json.Unmarshal(instance, &data); err != nil {
		return Pitches{}, fmt.Errorf("station names: %w", err)
	}
	return Pitches{high: Set(data.Stations.High), low: Set(data.Stations.Low)}, nil
}

// Validate ports TrainAnnouncementSystem.validateStationExists: it refuses a
// station without a recording, with the message the website alerts.
func (p Pitches) Validate(crs, pitch string) error {
	recorded := p.high
	if pitch == "low" {
		recorded = p.low
	}
	if recorded[crs] {
		return nil
	}
	name, ok := StationName(crs)
	if !ok {
		name = "undefined"
	}
	return fmt.Errorf(
		"Unfortunately, we don't have the recording for %s in the needed type (type: %s). If you can record this, please do so, then create an issue or PR on GitHub!",
		name, pitch,
	)
}

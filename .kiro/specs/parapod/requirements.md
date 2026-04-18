# Requirements Document

## Introduction

ParaPod is a voice-first training app for special education paraprofessionals. Users listen to realistic audio scenarios featuring multiple character voices, respond aloud at decision points, and receive voice-based feedback from an AI coach. Scenarios are defined as spec files so that school districts can customize or extend the training library without modifying application code. The MVP targets mobile web browsers and runs almost entirely client-side, using ElevenLabs APIs for text-to-speech and speech evaluation. Completion data is stored locally on the device with no login required.

## Glossary

- **App**: The ParaPod mobile-first web application.
- **Para**: A paraprofessional — the primary end user of the App.
- **Scenario**: A structured training episode consisting of a narrative, one or more Decision Points, and a closing recap. Each Scenario is defined by a Scenario Spec file.
- **Scenario Spec**: A structured data file (e.g., JSON or YAML) that fully describes a Scenario's narrative content, character voices, Decision Points, expected response criteria, feedback text, and takeaways.
- **Scenario Library**: The collection of Scenarios available to the Para within the App.
- **Narrative**: The voice-only audio story that plays at the start of and between Decision Points in a Scenario.
- **Character**: A named persona within a Scenario Narrative whose lines are synthesized using a distinct ElevenLabs voice.
- **Decision Point**: A pause in the Narrative where the App prompts the Para to speak a response.
- **Response**: A spoken utterance by the Para recorded at a Decision Point.
- **Evaluator**: The component that assesses a Para's Response against the acceptance criteria defined in the Scenario Spec and produces Feedback.
- **Feedback**: Voice-based coaching delivered to the Para after a Response, either advancing the Scenario or offering an alternative to try.
- **Recap**: A voice-delivered summary of key takeaways played at the end of a completed Scenario.
- **Completion Record**: A locally stored record indicating that a Para has completed a given Scenario, including the date of completion.
- **Progress View**: A screen within the App that displays all Completion Records for the current device.
- **ElevenLabs API**: Third-party text-to-speech and conversational AI services used by the App for voice synthesis and response evaluation.
- **Supervisor**: A district administrator or program manager who may review a Para's Progress View on the same device.

---

## Requirements

### Requirement 1: Scenario Library Display

**User Story:** As a Para, I want to browse available training scenarios, so that I can choose the one most relevant to my current situation.

#### Acceptance Criteria

1. THE App SHALL display the Scenario Library as a list of available Scenarios when the Para opens the App.
2. THE App SHALL show the title, a brief description, estimated duration, and completion status for each Scenario in the Scenario Library.
3. WHEN a Scenario has a corresponding Completion Record on the device, THE App SHALL display that Scenario as completed in the Scenario Library.
4. THE App SHALL make each Scenario in the Scenario Library selectable so that the Para can start it.

---

### Requirement 2: Voice Narrative Playback

**User Story:** As a Para, I want to hear a realistic audio scenario with distinct character voices, so that I can engage with training that feels true to my work environment.

#### Acceptance Criteria

1. WHEN a Para selects a Scenario, THE App SHALL begin playing the Narrative using synthesized voices from the ElevenLabs API.
2. THE App SHALL assign each Character a distinct ElevenLabs voice as specified in the Scenario Spec.
3. THE App SHALL play Character lines sequentially in the order defined by the Scenario Spec without requiring Para interaction between lines.
4. WHILE the Narrative is playing, THE App SHALL display a minimal visual indicator confirming audio is active, without requiring the Para to look at the screen.
5. IF the ElevenLabs API returns an error during Narrative playback, THEN THE App SHALL notify the Para by voice that audio is temporarily unavailable and offer the option to retry.

---

### Requirement 3: Decision Point Interaction

**User Story:** As a Para, I want to be asked what I would do at key moments in a scenario, so that I can practice applying my training to realistic situations.

#### Acceptance Criteria

1. WHEN the Narrative reaches a Decision Point defined in the Scenario Spec, THE App SHALL pause playback and deliver a voice prompt asking the Para what they would do.
2. WHEN the Decision Point prompt has finished playing, THE App SHALL activate the microphone and begin recording the Para's Response.
3. THE App SHALL record the Para's Response until the Para stops speaking or a maximum of 60 seconds has elapsed, whichever comes first.
4. IF the Para does not speak within 10 seconds of the microphone activating, THEN THE App SHALL deliver a voice reminder that a response is expected and restart the 10-second silence timer once.
5. IF the Para does not speak within 10 seconds after the reminder, THEN THE App SHALL deliver a voice prompt offering the Para the option to skip the Decision Point or replay the preceding Narrative segment.

---

### Requirement 4: Response Evaluation and Feedback

**User Story:** As a Para, I want to receive warm, specific feedback on my responses, so that I can understand what I did well and what I could improve.

#### Acceptance Criteria

1. WHEN the Para finishes speaking a Response, THE App SHALL send the Response audio to the Evaluator for assessment.
2. THE Evaluator SHALL assess the Response against the acceptance criteria specified in the Scenario Spec and produce a Feedback result indicating whether the Response meets the criteria.
3. WHEN the Evaluator produces a Feedback result, THE App SHALL deliver the Feedback to the Para by voice using the ElevenLabs API.
4. THE Feedback SHALL be delivered in a coaching tone that acknowledges what the Para said before offering guidance, rather than delivering a binary pass/fail verdict.
5. WHEN the Evaluator determines that the Response meets the criteria, THE App SHALL advance the Scenario to the next Narrative segment or Decision Point after delivering Feedback.
6. WHEN the Evaluator determines that the Response does not meet the criteria, THE App SHALL offer the Para the option by voice to try an alternative response or to continue to the next segment.
7. IF the ElevenLabs API returns an error during Feedback synthesis, THEN THE App SHALL notify the Para by voice using a fallback synthesizer or display a brief on-screen message and offer the option to replay the Feedback.

---

### Requirement 5: Scenario Completion and Recap

**User Story:** As a Para, I want to hear a summary of what I learned at the end of a scenario, so that I leave with clear takeaways I can apply on the job.

#### Acceptance Criteria

1. WHEN the Para completes the final Decision Point of a Scenario, THE App SHALL play the Recap defined in the Scenario Spec using the ElevenLabs API.
2. THE Recap SHALL summarize the key takeaways in three or fewer voice segments as defined in the Scenario Spec.
3. WHEN the Recap finishes playing, THE App SHALL create a Completion Record for the Scenario and store it locally on the device.
4. WHEN the Completion Record is stored, THE App SHALL deliver a brief voice confirmation to the Para indicating that the Scenario is marked complete.
5. WHEN the Completion Record is stored, THE App SHALL return the Para to the Scenario Library.

---

### Requirement 6: Local Completion Tracking

**User Story:** As a Para and supervisor, I want to see which scenarios have been completed on this device, so that I can track training progress without needing an account.

#### Acceptance Criteria

1. THE App SHALL store all Completion Records in browser local storage on the device without requiring the Para to create an account or log in.
2. THE App SHALL provide a Progress View accessible from the Scenario Library that lists all Completion Records, each showing the Scenario title and the date of completion.
3. WHEN the Para or Supervisor views the Progress View, THE App SHALL display Completion Records sorted by completion date, most recent first.
4. THE App SHALL retain Completion Records across App sessions until the Para explicitly clears them.
5. WHEN the Para explicitly requests that Completion Records be cleared, THE App SHALL delete all Completion Records from local storage and display an empty Progress View.

---

### Requirement 7: Scenario Spec System

**User Story:** As a district administrator, I want to define and modify training scenarios by editing spec files rather than application code, so that I can customize training content without developer involvement.

#### Acceptance Criteria

1. THE App SHALL load Scenario content exclusively from Scenario Spec files, with no Scenario narrative, Decision Point, or Feedback content hardcoded in application logic.
2. THE Scenario Spec SHALL define, at minimum: scenario title, description, estimated duration, ordered Narrative segments with Character assignments, Decision Points with acceptance criteria and Feedback text, and Recap content.
3. WHEN the App starts, THE App SHALL parse all Scenario Spec files present in the designated spec directory and populate the Scenario Library with the parsed results.
4. IF a Scenario Spec file fails validation on parse, THEN THE App SHALL log a descriptive error identifying the file and the validation failure and exclude that Scenario from the Scenario Library without crashing.
5. THE Scenario Spec parser SHALL produce an equivalent in-memory Scenario object when parsing a valid Scenario Spec file that has been serialized and re-parsed (round-trip property).

---

### Requirement 8: Mobile-First Accessibility

**User Story:** As a Para, I want to use this app hands-free on my phone during my commute, so that I can train during time I already have without needing to look at a screen.

#### Acceptance Criteria

1. THE App SHALL deliver all instructional content — Narratives, Decision Point prompts, Feedback, and Recaps — by voice so that the Para is not required to read the screen to complete a Scenario.
2. THE App SHALL function correctly on mobile browsers on iOS 16 or later and Android 10 or later without requiring installation of a native app.
3. THE App SHALL request microphone permission from the device operating system before the first Decision Point and explain to the Para by voice why the permission is needed.
4. IF the Para denies microphone permission, THEN THE App SHALL deliver a voice explanation of the impact and offer a text-based fallback for Decision Point responses.
5. THE App SHALL remain fully operable using only voice and tap interactions, with no gesture that requires precise visual targeting.

---

### Requirement 9: MVP Scenario Content

**User Story:** As a hackathon judge and district administrator, I want to see five fully voiced scenarios and five spec-only scenarios, so that I can evaluate both the training content quality and the extensibility of the spec system.

#### Acceptance Criteria

1. THE App SHALL include exactly five Scenarios with complete Scenario Spec files and fully synthesized ElevenLabs voice audio available at launch.
2. THE App SHALL include exactly five additional Scenarios defined as Scenario Spec files with content complete but without pre-synthesized audio, visible in the Scenario Library and clearly labeled as preview content.
3. THE App SHALL synthesize voice audio for preview Scenarios on demand using the ElevenLabs API when a Para selects one, subject to API availability.
4. WHEN a preview Scenario is selected and the ElevenLabs API is unavailable, THE App SHALL inform the Para by voice or on-screen message that the Scenario requires a network connection.

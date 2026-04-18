export function LandingPage() {
  return (
    <div className="landing">
      {/* Hero */}
      <header className="landing-hero">
        <div className="landing-hero-bg" aria-hidden="true">
          <svg className="landing-waveform" viewBox="0 0 1200 200" preserveAspectRatio="none">
            <path className="wave-path" d="M0,100 Q150,20 300,100 T600,100 T900,100 T1200,100" fill="none" stroke="currentColor" strokeWidth="2" />
            <path className="wave-path wave-path-2" d="M0,100 Q150,180 300,100 T600,100 T900,100 T1200,100" fill="none" stroke="currentColor" strokeWidth="1.5" />
          </svg>
        </div>
        <div className="landing-container">
          <nav className="landing-nav">
            <div className="landing-logo">
              <img src="/logo.png" alt="ParaPod" className="landing-logo-img" />
              <span className="landing-logo-text">ParaPod</span>
            </div>
          </nav>
          <div className="landing-hero-content">
            <h1 className="landing-headline">Voice training for the paras nobody trained.</h1>
            <p className="landing-subheadline">
              Paraprofessionals do high-stakes work with students who need the most support, and most of them were hired fast and placed into classrooms faster. ParaPod is voice-based scenario training built for paras to use on their commute, at home, or between shifts. Listen, respond aloud, get feedback. That's it.
            </p>
            <a href="#/app" className="landing-cta">Try ParaPod</a>
            <p className="landing-cta-note">No signup needed. No data stored.</p>
          </div>
        </div>
      </header>

      {/* The Problem */}
      <section className="landing-section">
        <div className="landing-section-eyebrow">01</div>
        <h2 className="landing-section-heading">The Problem</h2>
        <p className="landing-section-body">
          Paraprofessionals make up roughly 40% of the special education workforce in the United States and receive some of the least structured training. Districts can't afford in-person PD at the scale paras need. New paras walk into classrooms supporting students with significant needs without a shared vocabulary for what to do when things go sideways.
        </p>
        <div className="landing-stat">
          <span className="landing-stat-number">~40%</span>
          <span className="landing-stat-label">of America's SpEd workforce. Roughly 20 hours of training.</span>
        </div>
      </section>

      {/* How It Works */}
      <section className="landing-section">
        <div className="landing-section-eyebrow">02</div>
        <h2 className="landing-section-heading">How It Works</h2>
        <div className="landing-steps">
          <div className="landing-step">
            <div className="landing-step-icon">🎧</div>
            <h3 className="landing-step-title">Pick a scenario</h3>
            <p className="landing-step-desc">Real situations paras face daily, from sensory overload to transition refusals to running a behavior plan.</p>
          </div>
          <div className="landing-step">
            <div className="landing-step-icon">🎙</div>
            <h3 className="landing-step-title">Listen and respond aloud</h3>
            <p className="landing-step-desc">The scenario plays in voice. At decision points, you speak your response.</p>
          </div>
          <div className="landing-step">
            <div className="landing-step-icon">💬</div>
            <h3 className="landing-step-title">Get voice coaching in the moment</h3>
            <p className="landing-step-desc">An AI coach gives feedback on what you said, referencing the actual situation. Try again or move on.</p>
          </div>
        </div>
      </section>

      {/* What You'll Practice */}
      <section className="landing-section">
        <div className="landing-section-eyebrow">03</div>
        <h2 className="landing-section-heading">What You'll Practice</h2>
        <div className="landing-skills">
          <div className="landing-skill-card"><span className="skill-pill" data-skill="Transitions">Transitions</span><p>Supporting a student who refuses to leave a preferred activity.</p></div>
          <div className="landing-skill-card"><span className="skill-pill" data-skill="De-escalation">De-escalation</span><p>Reading pre-crisis signs and reducing demands before a meltdown.</p></div>
          <div className="landing-skill-card"><span className="skill-pill" data-skill="AAC">AAC</span><p>Protecting wait time for a student using a communication device.</p></div>
          <div className="landing-skill-card"><span className="skill-pill" data-skill="Behavior Plans">Behavior Plans</span><p>Running a team-built BIP consistently without breaking the relationship.</p></div>
          <div className="landing-skill-card"><span className="skill-pill" data-skill="Safety">Safety</span><p>Responding to emergencies while keeping students calm.</p></div>
          <div className="landing-skill-card"><span className="skill-pill" data-skill="Routines">Routines</span><p>Managing lunchroom behavior and morning arrivals.</p></div>
        </div>
      </section>

      {/* Who It's For */}
      <section className="landing-section">
        <div className="landing-section-eyebrow">04</div>
        <h2 className="landing-section-heading">Who It's For</h2>
        <ul className="landing-audience-list">
          <li>Paraprofessionals hired into SpEd placements, especially early in their first year</li>
          <li>New one-to-one aides supporting students with significant needs</li>
          <li>SpEd admins and program managers who want a training format their paras can actually use</li>
          <li>Anyone training for a paraprofessional role before they start</li>
        </ul>
      </section>

      {/* Who Built This */}
      <section className="landing-section">
        <div className="landing-section-eyebrow">05</div>
        <h2 className="landing-section-heading">Who Built This</h2>
        <p className="landing-section-body">
          I'm Megan Hsu, a Special Education Program Manager supervising SpEd teams across schools. Districts rarely have the capacity to train every group of their employees, and paras are almost always the group that gets overlooked. They're also the staff working most closely with students who need the most support. I built ParaPod in a week for ElevenHacks #5 to fill part of a gap districts can't close on their own.
        </p>
      </section>

      {/* Final CTA */}
      <section className="landing-section landing-final-cta">
        <p className="landing-final-tagline">Five minutes. No signup. Your commute, your classroom, your call.</p>
        <a href="#/app" className="landing-cta">Try ParaPod</a>
      </section>

      {/* Footer */}
      <footer className="landing-footer">
        <p>Built for <a href="https://elevenlabs.io" target="_blank" rel="noopener noreferrer">ElevenHacks #5</a> with <a href="https://elevenlabs.io" target="_blank" rel="noopener noreferrer">ElevenLabs</a> and <a href="https://kiro.dev" target="_blank" rel="noopener noreferrer">Kiro</a></p>
        <p>Megan Hsu · <a href="#/app">Open ParaPod</a></p>
      </footer>
    </div>
  );
}

import "./landing.css";

const capabilities = [
  {
    title: "Adaptive AI interviews",
    description: "Interview flows that adapt questions and follow-ups to a candidate's responses.",
  },
  {
    title: "Coding assessments",
    description:
      "Evaluate problem-solving skills through structured DSA challenges and Java code execution.",
  },
  {
    title: "Performance evaluation",
    description:
      "Review correctness, efficiency, reasoning and candidate performance using structured reports.",
  },
];

const workflow = [
  {
    title: "Configure an interview",
    description: "Define the role, technical topics, difficulty and assessment requirements.",
  },
  {
    title: "Conduct an AI interview",
    description:
      "Candidates answer technical questions and solve coding challenges in an interview environment.",
  },
  {
    title: "Review candidate performance",
    description: "Recruiters review assessment evidence, evaluation scores and feedback.",
  },
];

const exampleCode = `class Solution {
    public int max(int[] nums) {
        int best = nums[0];

        for (int n : nums) {
            best = Math.max(best, n);
        }

        return best;
    }
}`;

export function LandingPage() {
  return (
    <div className="landing-page">
      <section className="landing-hero container">
        <div className="hero-content">
          <h1>
            Better technical interviews.
            <span className="hero-accent"> More meaningful hiring decisions.</span>
          </h1>

          <p className="hero-description">
            AlgoHire is an AI-powered technical assessment platform designed to help hiring teams
            evaluate problem-solving skills through adaptive interviews.
          </p>

          <div className="hero-actions">
            <a href="#platform" className="button button--primary">
              Explore the platform
            </a>

            <a href="#workflow" className="button button--secondary">
              How it works
            </a>
          </div>

          <p className="development-note">Platform currently in development.</p>
        </div>

        <figure className="interview-preview">
          <div className="preview-header">
            <span>Technical interview</span>
            <span className="preview-label">Preview</span>
          </div>

          <div className="preview-body">
            <div className="interviewer-panel">
              <h2>AI interviewer</h2>

              <div className="interviewer-message">
                Given a non-empty integer array, find the maximum element efficiently.
              </div>

              <div className="candidate-message">
                I would traverse the array once and maintain the maximum value.
              </div>

              <div className="interviewer-message">
                What is the time and space complexity of your approach?
              </div>
            </div>

            <div className="editor-panel">
              <div className="editor-header">Solution.java</div>

              <pre>
                <code>{exampleCode}</code>
              </pre>

              <div className="editor-footer">Language: Java</div>
            </div>
          </div>

          <figcaption className="preview-caption">Illustrative interview environment</figcaption>
        </figure>
      </section>

      <section id="platform" className="landing-section container">
        <div className="section-heading">
          <h2>Built for technical hiring</h2>

          <p className="muted">
            Designed to bring interviews, coding assessments and evaluation into one platform.
          </p>
        </div>

        <div className="capability-grid">
          {capabilities.map((capability) => (
            <article key={capability.title} className="capability-card">
              <h3>{capability.title}</h3>

              <p>{capability.description}</p>
            </article>
          ))}
        </div>
      </section>

      <section id="workflow" className="landing-section workflow-section">
        <div className="container">
          <div className="section-heading">
            <h2>From assessment to decision</h2>

            <p className="muted">The planned AlgoHire interview workflow.</p>
          </div>

          <div className="workflow-grid">
            {workflow.map((step, index) => (
              <article key={step.title} className="workflow-card">
                <span className="workflow-number">{index + 1}</span>

                <h3>{step.title}</h3>

                <p>{step.description}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section className="landing-section container">
        <div className="audience-grid">
          <article className="audience-card">
            <h2>For hiring teams</h2>

            <p className="muted">
              Create consistent technical assessments, manage candidates and review interview
              evidence in an organization workspace.
            </p>
          </article>

          <article className="audience-card">
            <h2>For candidates</h2>

            <p className="muted">
              Demonstrate your coding and problem-solving skills through an interactive interview
              experience.
            </p>
          </article>
        </div>
      </section>
    </div>
  );
}

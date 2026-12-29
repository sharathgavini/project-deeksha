import { Component, type ReactNode } from "react";

type State = { failed: boolean };

// Catches stale lazy-loaded chunk failures after an app update (and unexpected
// screen render errors) so the page never turns completely blank.
export class ScreenBoundary extends Component<{ children: ReactNode }, State> {
  state: State = { failed: false };

  static getDerivedStateFromError(): State {
    return { failed: true };
  }

  render() {
    if (!this.state.failed) return this.props.children;
    return (
      <main className="auth">
        <small>DEEKSHA</small>
        <h1>Reload needed</h1>
        <p>Deeksha was updated or this screen could not load.</p>
        <div className="buttons">
          <button className="primary" onClick={() => location.reload()}>
            Reload
          </button>
        </div>
      </main>
    );
  }
}

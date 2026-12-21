import React from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

export default class ErrorBoundary extends React.Component {
  constructor(props) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error) {
    return { hasError: true, error };
  }

  componentDidCatch(error, info) {
    console.error("[UI ErrorBoundary]", error, info);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div style={{ minHeight: "60vh", display: "grid", placeItems: "center", padding: 24 }}>
          <div className="glass-panel" style={{ maxWidth: 460, width: "100%", padding: 28, textAlign: "center" }}>
            <div
              style={{
                width: 48,
                height: 48,
                borderRadius: 12,
                background: "rgba(244, 63, 94, 0.14)",
                border: "1px solid rgba(244, 63, 94, 0.32)",
                display: "grid",
                placeItems: "center",
                margin: "0 auto 14px",
                color: "var(--accent-rose)",
              }}
            >
              <AlertTriangle size={22} />
            </div>
            <h2 style={{ margin: "0 0 8px", fontSize: "1.15rem" }}>Unexpected Interface Error</h2>
            <p style={{ margin: "0 0 20px", fontSize: "0.875rem", color: "var(--text-secondary)", lineHeight: 1.55 }}>
              {this.state.error?.message || "A rendering error occurred while displaying this view."}
            </p>
            <button
              type="button"
              className="aw-btn aw-btn-primary"
              onClick={() => this.setState({ hasError: false, error: null })}
            >
              <RotateCcw size={15} />
              Recover View
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

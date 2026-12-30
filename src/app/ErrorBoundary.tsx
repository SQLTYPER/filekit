import { Component, type ErrorInfo, type ReactNode } from "react";
import { AlertTriangle, RotateCcw } from "lucide-react";

interface ErrorBoundaryProps {
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  public state: ErrorBoundaryState = {
    hasError: false,
    message: "",
  };

  public static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return {
      hasError: true,
      message: error.message || "An unexpected interface error occurred.",
    };
  }

  public componentDidCatch(error: Error, info: ErrorInfo): void {
    // Keep error logging minimal and free of user file contents.
    console.error("FileKit boundary caught error:", error.name, info.componentStack?.slice(0, 240));
  }

  private handleReload = (): void => {
    this.setState({ hasError: false, message: "" });
  };

  public render(): ReactNode {
    if (this.state.hasError) {
      return (
        <div
          role="alert"
          className="flex h-full w-full items-center justify-center bg-app p-8 text-text-primary"
        >
          <div className="w-full max-w-md rounded-xl border border-border-default bg-surface p-6 shadow-md">
            <div className="mb-4 flex h-10 w-10 items-center justify-center rounded-lg bg-danger-soft text-danger">
              <AlertTriangle className="h-5 w-5" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-semibold tracking-tight">Something went wrong</h1>
            <p className="mt-2 text-sm text-text-secondary">
              FileKit encountered an unexpected error in the interface. Your files were not modified.
            </p>
            {this.state.message && (
              <p className="mt-3 rounded-lg border border-border-subtle bg-inset px-3 py-2 font-mono text-xs text-text-muted">
                {this.state.message}
              </p>
            )}
            <button
              type="button"
              onClick={this.handleReload}
              className="mt-5 inline-flex items-center gap-2 rounded-lg bg-accent px-4 py-2 text-sm font-medium text-accent-contrast transition-colors hover:bg-accent-hover"
            >
              <RotateCcw className="h-4 w-4" aria-hidden="true" />
              Restore workspace
            </button>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

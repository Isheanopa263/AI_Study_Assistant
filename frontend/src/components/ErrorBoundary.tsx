import React, { Component, ErrorInfo, ReactNode } from "react";
import {
  AlertTriangle,
  RefreshCw,
  Home,
  ChevronDown,
  ChevronUp,
} from "lucide-react";

export interface ErrorBoundaryProps {
  children: ReactNode;
  fallbackTitle?: string;
  fallbackMessage?: string;
  onReset?: () => void;
}

interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
  showDetails: boolean;
}

export class ErrorBoundary extends Component<
  ErrorBoundaryProps,
  ErrorBoundaryState
> {
  constructor(props: ErrorBoundaryProps) {
    super(props);
    this.state = {
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false,
    };
  }

  static getDerivedStateFromError(error: Error): Partial<ErrorBoundaryState> {
    return {
      hasError: true,
      error,
    };
  }

  componentDidCatch(error: Error, errorInfo: ErrorInfo): void {
    this.setState({ errorInfo });
    // Production telemetry hook (e.g. Sentry, Datadog, console audit)
    console.error(
      "[AI Study Assistant Error Boundary Caught]:",
      error,
      errorInfo,
    );
  }

  handleReset = (): void => {
    if (this.props.onReset) {
      this.props.onReset();
    }
    this.setState({
      hasError: false,
      error: null,
      errorInfo: null,
      showDetails: false,
    });
  };

  handleNavigateHome = (): void => {
    this.handleReset();
    window.location.href = "/chat";
  };

  toggleDetails = (): void => {
    this.setState((prev) => ({ showDetails: !prev.showDetails }));
  };

  render(): ReactNode {
    if (this.state.hasError) {
      const { fallbackTitle, fallbackMessage } = this.props;
      const { error, errorInfo, showDetails } = this.state;

      return (
        <div className="h-full w-full min-h-[400px] flex items-center justify-center bg-[#FAF7ED] p-6 overflow-y-auto">
          <div className="w-full max-w-lg bg-[#FFFFFF] border-2 border-[#DEDCCF] rounded-2xl shadow-sm p-8 text-center">
            {/* Warning Badge Icon */}
            <div className="w-16 h-16 rounded-2xl bg-[#D6A928] text-[#073B25] flex items-center justify-center mx-auto mb-5">
              <AlertTriangle className="w-8 h-8 stroke-[2.2]" />
            </div>

            {/* Error Titles */}
            <h2 className="text-2xl font-bold text-[#073B25] mb-2">
              {fallbackTitle || "Something Went Wrong in This View"}
            </h2>
            <p className="text-sm text-[#777C76] mb-6 leading-relaxed">
              {fallbackMessage ||
                "An unexpected runtime error occurred while processing this component. Your workspace state is safe, and you can recover immediately."}
            </p>

            {/* Primary Action Buttons */}
            <div className="flex flex-col sm:flex-row items-center justify-center gap-3 mb-6">
              <button
                type="button"
                onClick={this.handleReset}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#073B25] text-[#FAF7ED] hover:bg-[#052D1B] font-semibold text-sm transition-colors shadow-sm"
              >
                <RefreshCw className="w-4 h-4 stroke-[2.2]" />
                Try Again
              </button>

              <button
                type="button"
                onClick={this.handleNavigateHome}
                className="w-full sm:w-auto inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-[#F1EBD9] text-[#073B25] hover:bg-[#DEDCCF] font-semibold text-sm transition-colors border border-[#DEDCCF]"
              >
                <Home className="w-4 h-4 stroke-[2.2]" />
                Return to Chat
              </button>
            </div>

            {/* Technical Diagnostics Accordion */}
            {error && (
              <div className="text-left border-t border-[#DEDCCF] pt-4 mt-2">
                <button
                  type="button"
                  onClick={this.toggleDetails}
                  className="w-full flex items-center justify-between text-xs font-semibold text-[#777C76] hover:text-[#073B25] transition-colors py-1"
                >
                  <span>Technical Diagnostics</span>
                  {showDetails ? (
                    <ChevronUp className="w-4 h-4" />
                  ) : (
                    <ChevronDown className="w-4 h-4" />
                  )}
                </button>

                {showDetails && (
                  <div className="mt-3 p-3 bg-[#FAF7ED] border border-[#DEDCCF] rounded-lg overflow-x-auto text-[11px] font-mono text-[#252A26] max-h-48 overflow-y-auto space-y-2">
                    <div>
                      <strong className="text-[#073B25]">Error:</strong>{" "}
                      {error.toString()}
                    </div>
                    {errorInfo?.componentStack && (
                      <div>
                        <strong className="text-[#073B25]">
                          Component Stack:
                        </strong>
                        <pre className="whitespace-pre-wrap mt-1 text-[#777C76]">
                          {errorInfo.componentStack}
                        </pre>
                      </div>
                    )}
                  </div>
                )}
              </div>
            )}
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

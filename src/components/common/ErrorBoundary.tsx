import React, { Component, ErrorInfo, ReactNode } from 'react';
import { AlertTriangle, RefreshCw, Trash2 } from 'lucide-react';

interface Props {
  children: ReactNode;
  fallbackTitle?: string;
}

interface State {
  hasError: boolean;
  error: Error | null;
  errorInfo: ErrorInfo | null;
}

export class ErrorBoundary extends Component<Props, State> {
  public state: State = {
    hasError: false,
    error: null,
    errorInfo: null,
  };

  public static getDerivedStateFromError(error: Error): State {
    return { hasError: true, error, errorInfo: null };
  }

  public componentDidCatch(error: Error, errorInfo: ErrorInfo) {
    this.setState({ error, errorInfo });
    console.error('ErrorBoundary caught an unhandled error:', error, errorInfo);
  }

  private handleReload = () => {
    window.location.reload();
  };

  private handleResetStorage = () => {
    try {
      const keysToRemove = [
        'ucfm_auth_user',
        'ucfm_accounts_v2',
        'ucfm_files_v2',
        'ucfm_capabilities_v2',
        'ucfm_quotas_v2',
        'ucfm_pending_ops_v2',
        'ucfm_audit_logs_v2',
        'ucfm_theme_mode',
      ];
      keysToRemove.forEach((k) => localStorage.removeItem(k));
    } catch (e) {
      console.error('Failed to clear storage:', e);
    }
    window.location.reload();
  };

  public render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen w-screen flex flex-col items-center justify-center bg-[#0B101B] text-[#EEF0F4] p-6 font-sans">
          <div className="max-w-md w-full bg-[#0B101B] border border-[#222C42] rounded-xl p-6 shadow-[0_24px_48px_rgba(0,0,0,0.55)] flex flex-col items-center text-center">
            <div className="w-11 h-11 rounded-lg bg-[#2a1416] border border-[#5f2226] flex items-center justify-center text-[#f87171] mb-4">
              <AlertTriangle className="w-5 h-5 stroke-[1.5]" />
            </div>
            <h1 className="text-lg font-medium text-[#EEF0F4] mb-2">
              {this.props.fallbackTitle || 'Workspace recovery'}
            </h1>
            <p className="text-[13px] text-[#9DA7BB] mb-4 leading-relaxed">
              DriveHub encountered an unexpected state and preserved your session.
            </p>

            {this.state.error && (
              <div className="w-full bg-[#0B101B] border border-[#222C42] rounded-lg p-3 text-left mb-6 overflow-hidden">
                <div className="text-[12px] font-mono text-[#fca5a5] truncate">
                  {this.state.error.message || 'Unknown error occurred'}
                </div>
              </div>
            )}

            <div className="flex flex-col sm:flex-row gap-3 w-full">
              <button
                type="button"
                onClick={this.handleReload}
                className="flex-1 flex items-center justify-center gap-2 px-4 py-2.5 bg-[#EEF0F4] hover:bg-white text-[#0B101B] rounded-lg font-medium text-[13px] transition-colors cursor-pointer"
              >
                <RefreshCw className="w-4 h-4 stroke-[1.5]" />
                Reload app
              </button>
              <button
                type="button"
                onClick={this.handleResetStorage}
                className="flex items-center justify-center gap-2 px-4 py-2.5 bg-[#121928] hover:bg-[#222C42] text-[#EEF0F4] rounded-lg font-medium text-[13px] transition-colors border border-[#222C42] cursor-pointer"
              >
                <Trash2 className="w-4 h-4 stroke-[1.5]" />
                Reset cache
              </button>
            </div>
          </div>
        </div>
      );
    }

    return this.props.children;
  }
}

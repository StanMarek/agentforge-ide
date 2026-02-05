/**
 * ChatPanel - Main chat interface container.
 *
 * Displays messages, permission requests, and input for an agent.
 */

import { Component, type ReactNode } from "react";
import type { AgentId } from "../../types/agent";
import { useAgentStore } from "../../stores/agentStore";
import { useAgentMessages } from "../../hooks/useAgentMessages";
import { ChatInput } from "./ChatInput";
import { MessageList } from "./MessageList";
import { InputRequestBanner } from "./InputRequestBanner";
import { PermissionCard } from "./PermissionCard";

/** Error boundary for catching render errors */
interface ErrorBoundaryState {
  hasError: boolean;
  error: Error | null;
}

class ChatErrorBoundary extends Component<
  { children: ReactNode },
  ErrorBoundaryState
> {
  constructor(props: { children: ReactNode }) {
    super(props);
    this.state = { hasError: false, error: null };
  }

  static getDerivedStateFromError(error: Error): ErrorBoundaryState {
    return { hasError: true, error };
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
          <p className="text-[#f7768e] font-medium mb-2">Chat Error</p>
          <p className="text-[#565f89] text-sm mb-4">
            {this.state.error?.message ?? "Unknown error"}
          </p>
          <pre className="text-xs text-[#565f89] bg-[#24283b] p-2 rounded max-w-full overflow-auto">
            {this.state.error?.stack?.slice(0, 500)}
          </pre>
        </div>
      );
    }
    return this.props.children;
  }
}

interface ChatPanelProps {
  agentId: AgentId;
}

/** Stable empty array to avoid infinite re-renders from Zustand selectors */
const EMPTY_PERMISSIONS: never[] = [];

function ChatPanelContent({ agentId }: ChatPanelProps) {
  const messages = useAgentMessages(agentId);
  const agent = useAgentStore((state) => state.agents.get(agentId));
  const pendingPermissions = useAgentStore(
    (state) => state.pendingPermissions.get(agentId) ?? EMPTY_PERMISSIONS
  );
  const sendInput = useAgentStore((state) => state.sendInput);

  const isWaitingForPermission = agent?.status === "waiting_for_permission";
  const firstDenial = pendingPermissions[0];

  const handleSend = (message: string) => {
    sendInput(agentId, message);
  };

  const handleApprove = () => {
    sendInput(agentId, "yes");
  };

  const handleDeny = () => {
    sendInput(agentId, "no");
  };

  return (
    <div className="flex flex-col h-full bg-[#1a1b26]">
      {/* Input request banner */}
      {isWaitingForPermission && (
        <InputRequestBanner
          reason={
            firstDenial?.tool_name
              ? `${firstDenial.tool_name} requires permission`
              : undefined
          }
        />
      )}

      {/* Messages */}
      <MessageList messages={messages} />

      {/* Permission card (if waiting) */}
      {isWaitingForPermission && firstDenial && (
        <div className="px-4 pb-2">
          <PermissionCard
            denial={firstDenial}
            onApprove={handleApprove}
            onDeny={handleDeny}
          />
        </div>
      )}

      {/* Input */}
      <ChatInput
        onSend={handleSend}
        disabled={!isWaitingForPermission}
        placeholder={
          isWaitingForPermission
            ? "Respond to permission request..."
            : "Agent is working..."
        }
      />
    </div>
  );
}

/** ChatPanel wrapped with error boundary */
export function ChatPanel({ agentId }: ChatPanelProps) {
  return (
    <ChatErrorBoundary>
      <ChatPanelContent agentId={agentId} />
    </ChatErrorBoundary>
  );
}

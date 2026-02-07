/**
 * ChatPanel - Main chat interface container.
 *
 * Displays messages, permission requests, and input for an agent.
 * Uses v3 warm muted palette.
 */

import { Component, type ReactNode } from "react";
import type { AgentId } from "../../types/agent";
import { useAgentStore } from "../../stores/agentStore";
import { useAgentMessages } from "../../hooks/useAgentMessages";
import { isActiveStatus, getStatusText } from "../../utils/agentStatus";
import { ChatInput } from "./ChatInput";
import { MessageList } from "./MessageList";
import { InputRequestBanner } from "./InputRequestBanner";
import { PermissionCard } from "./PermissionCard";
import { QuickResponses, getQuickResponseOptions } from "./QuickResponses";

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

  componentDidCatch(error: Error, info: React.ErrorInfo) {
    console.error("[ChatErrorBoundary]", error, info.componentStack);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="flex-1 flex flex-col items-center justify-center p-4 text-center">
          <p className="text-[#c06060] font-medium mb-2">Chat Error</p>
          <p className="text-[#606060] text-sm mb-4">
            {this.state.error?.message ?? "Unknown error"}
          </p>
          <pre className="text-xs text-[#606060] bg-[#1c1c1c] p-2 rounded max-w-full overflow-auto">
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

  // Determine if agent is actively working
  const statusText = agent ? getStatusText(agent.status) : "stopped";
  const isWorking = isActiveStatus(statusText);

  const handleSend = async (message: string) => {
    try {
      await sendInput(agentId, message);
    } catch (err) {
      console.error("[ChatPanel] Failed to send message:", err);
    }
  };

  const handleApprove = async () => {
    // In JSON stream mode, the `result` event with permission_denials ends Claude's turn.
    // Sending just "yes" starts a new turn where Claude doesn't know what to retry.
    // Instead, send an explicit message with the denied tool details so Claude retries it.
    try {
      if (firstDenial) {
        const toolName = firstDenial.tool_name;
        const input = firstDenial.tool_input;
        const filePath = typeof input.file_path === "string" ? input.file_path : undefined;
        const command = typeof input.command === "string" ? input.command : undefined;
        const detail = filePath ? ` on "${filePath}"` : command ? ` with command "${command}"` : "";
        await sendInput(agentId, `I approve. Please proceed with the ${toolName} tool call${detail}. You have permission.`, true);
      } else {
        await sendInput(agentId, "I approve. Please proceed with the tool call. You have permission.", true);
      }
    } catch (err) {
      console.error("[ChatPanel] Failed to approve:", err);
    }
  };

  const handleDeny = async () => {
    try {
      if (firstDenial) {
        await sendInput(agentId, `I do not approve the ${firstDenial.tool_name} tool call. Please find an alternative approach.`, true);
      } else {
        await sendInput(agentId, "I do not approve. Please find an alternative approach.", true);
      }
    } catch (err) {
      console.error("[ChatPanel] Failed to deny:", err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[var(--bg-chat)]">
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
      <MessageList messages={messages} isWorking={isWorking} />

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

      {/* Quick responses (when waiting for permission) */}
      {isWaitingForPermission && (
        <QuickResponses
          options={getQuickResponseOptions(
            firstDenial?.tool_name,
            firstDenial?.tool_input
          )}
          onSelect={handleSend}
          onApprove={handleApprove}
        />
      )}

      {/* Input */}
      <ChatInput
        onSend={handleSend}
        disabled={false}
        attention={isWaitingForPermission}
        placeholder={
          isWaitingForPermission
            ? "Respond to permission request..."
            : "Send a message to the agent..."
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

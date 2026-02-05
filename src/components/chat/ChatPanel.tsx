/**
 * ChatPanel - Main chat interface container.
 *
 * Displays messages, permission requests, and input for an agent.
 * Replaces the terminal view when in chat mode.
 */

import { useAgentStore } from "../../stores/agentStore";
import { useAgentMessages } from "../../hooks/useAgentMessages";
import { MessageList } from "./MessageList";
import { ChatInput } from "./ChatInput";
import { InputRequestBanner } from "./InputRequestBanner";
import { PermissionCard } from "./PermissionCard";
import type { AgentId } from "../../types/agent";

interface ChatPanelProps {
  agentId: AgentId;
}

export function ChatPanel({ agentId }: ChatPanelProps) {
  const messages = useAgentMessages(agentId);
  const agent = useAgentStore((state) => state.agents.get(agentId));
  const pendingPermissions = useAgentStore(
    (state) => state.pendingPermissions.get(agentId) ?? []
  );
  const sendInput = useAgentStore((state) => state.sendInput);

  const isWaitingForPermission = agent?.status === "waiting_for_permission";
  const firstDenial = pendingPermissions[0];

  const handleSend = async (message: string) => {
    try {
      await sendInput(agentId, message);
    } catch (err) {
      console.error(`Failed to send input to agent ${agentId}:`, err);
    }
  };

  const handleApprove = async () => {
    try {
      await sendInput(agentId, "yes");
    } catch (err) {
      console.error(`Failed to approve permission for agent ${agentId}:`, err);
    }
  };

  const handleDeny = async () => {
    try {
      await sendInput(agentId, "no");
    } catch (err) {
      console.error(`Failed to deny permission for agent ${agentId}:`, err);
    }
  };

  return (
    <div className="flex flex-col h-full bg-[#1a1b26]" data-testid="chat-panel">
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

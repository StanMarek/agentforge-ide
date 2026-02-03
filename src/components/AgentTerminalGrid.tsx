/**
 * AgentTerminalGrid - Dynamic grid layout for agent terminals.
 *
 * Automatically arranges terminals based on count:
 * - 0 agents: Empty state with helpful message
 * - 1 agent: Full width/height single panel
 * - 2 agents: Horizontal 50/50 split
 * - 3-4 agents: 2x2 grid using nested PanelGroups
 */

import { PanelGroup, Panel, PanelResizeHandle } from "react-resizable-panels";
import { AgentPanel } from "./AgentPanel";
import type { AgentId } from "../types/agent";

export interface AgentTerminalGridProps {
  /** Agent IDs to display in the grid */
  agentIds: AgentId[];
  /** Optional CSS class for container */
  className?: string;
}

/**
 * Empty state component shown when no agents are visible.
 */
function EmptyState() {
  return (
    <div className="flex flex-col items-center justify-center h-full bg-[#0f0f14] text-center px-8">
      {/* Large muted terminal icon */}
      <svg
        xmlns="http://www.w3.org/2000/svg"
        viewBox="0 0 24 24"
        fill="none"
        stroke="currentColor"
        strokeWidth="1.5"
        className="w-16 h-16 text-[#3b4261] mb-4"
      >
        <rect x="2" y="4" width="20" height="16" rx="2" />
        <path d="M6 10l3 2-3 2" />
        <path d="M11 14h4" />
      </svg>

      <h2 className="text-xl font-semibold text-[#565f89] mb-2">
        No Agents Running
      </h2>
      <p className="text-[#3b4261] max-w-sm mb-4">
        Create a new agent from the sidebar to get started.
        Agents will appear here as interactive terminals.
      </p>
      {/* TODO: Add platform detection for cross-platform shortcut display */}
      <p className="text-xs text-[#3b4261]">
        <kbd className="px-1.5 py-0.5 bg-[#1a1b26] rounded border border-[#3b4261]">
          ⌘N
        </kbd>
        {" "}to create new agent
      </p>
    </div>
  );
}

/**
 * Single agent layout - full width/height.
 */
function SingleAgentLayout({ agentId }: { agentId: AgentId }) {
  return <AgentPanel agentId={agentId} className="h-full" />;
}

/**
 * Two agent layout - horizontal 50/50 split.
 */
function TwoAgentLayout({ agentIds }: { agentIds: [AgentId, AgentId] }) {
  return (
    <PanelGroup direction="horizontal" autoSaveId="agentforge-grid-2">
      <Panel id={agentIds[0]} minSize={20} order={1}>
        <AgentPanel agentId={agentIds[0]} className="h-full" />
      </Panel>

      <PanelResizeHandle className="resize-handle-horizontal" />

      <Panel id={agentIds[1]} minSize={20} order={2}>
        <AgentPanel agentId={agentIds[1]} className="h-full" />
      </Panel>
    </PanelGroup>
  );
}

/**
 * 2x2 grid layout for 3-4 agents.
 */
function GridLayout({ agentIds }: { agentIds: AgentId[] }) {
  const [first, second, third, fourth] = agentIds;

  return (
    <PanelGroup direction="vertical" autoSaveId="agentforge-grid-rows">
      {/* Top row */}
      <Panel minSize={20} order={1}>
        <PanelGroup direction="horizontal" autoSaveId="agentforge-grid-top">
          <Panel id={first} minSize={20} order={1}>
            <AgentPanel agentId={first} className="h-full" />
          </Panel>

          {second && (
            <>
              <PanelResizeHandle className="resize-handle-horizontal" />
              <Panel id={second} minSize={20} order={2}>
                <AgentPanel agentId={second} className="h-full" />
              </Panel>
            </>
          )}
        </PanelGroup>
      </Panel>

      {/* Bottom row - only if there's a third agent */}
      {third && (
        <>
          <PanelResizeHandle className="resize-handle-vertical" />
          <Panel minSize={20} order={2}>
            <PanelGroup direction="horizontal" autoSaveId="agentforge-grid-bottom">
              <Panel id={third} minSize={20} order={1}>
                <AgentPanel agentId={third} className="h-full" />
              </Panel>

              {fourth && (
                <>
                  <PanelResizeHandle className="resize-handle-horizontal" />
                  <Panel id={fourth} minSize={20} order={2}>
                    <AgentPanel agentId={fourth} className="h-full" />
                  </Panel>
                </>
              )}
            </PanelGroup>
          </Panel>
        </>
      )}
    </PanelGroup>
  );
}

/**
 * Dynamic terminal grid that arranges agent panels based on count.
 */
export function AgentTerminalGrid({ agentIds, className = "" }: AgentTerminalGridProps) {
  const count = agentIds.length;

  return (
    <div className={`h-full bg-[#0f0f14] ${className}`}>
      {count === 0 && <EmptyState />}
      {count === 1 && <SingleAgentLayout agentId={agentIds[0]} />}
      {count === 2 && <TwoAgentLayout agentIds={[agentIds[0], agentIds[1]]} />}
      {count >= 3 && <GridLayout agentIds={agentIds.slice(0, 4)} />}
    </div>
  );
}

export default AgentTerminalGrid;

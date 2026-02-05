/**
 * OrchestratorPanel - Left sidebar for agent management.
 *
 * Features:
 * - Header with "Agents" title, running count badge, and "New Agent" button
 * - Collapsible agent creation form with name, model, and working directory inputs
 * - Scrollable list of all agents with:
 *   - Status indicator dot
 *   - Agent name
 *   - Visibility toggle (highlight when visible in grid)
 *   - Stop button
 * - Empty state message when no agents exist
 */

import { useState } from "react";
import { useAgentStore } from "../stores/agentStore";
import { getStatusProps, getStatusText } from "../utils/agentStatus";
import type { AgentInfo } from "../types/agent";

export interface OrchestratorPanelProps {
  /** Optional CSS class for container */
  className?: string;
}

/** Agent list item component */
function AgentListItem({
  agent,
  isVisible,
}: {
  agent: AgentInfo;
  isVisible: boolean;
}) {
  const stopAgent = useAgentStore((state) => state.stopAgent);
  const toggleAgentVisibility = useAgentStore((state) => state.toggleAgentVisibility);

  const statusProps = getStatusProps(agent.status);
  const statusText = getStatusText(agent.status);
  const isStoppable = statusText === "running" || statusText === "busy" || statusText === "starting";

  const handleStop = (e: React.MouseEvent) => {
    e.stopPropagation();
    // Let errors propagate to store's lastError handling (displays error toast)
    stopAgent(agent.id);
  };

  const handleToggleVisibility = () => {
    toggleAgentVisibility(agent.id);
  };

  return (
    <div
      onClick={handleToggleVisibility}
      className={`
        flex items-center gap-2 px-3 py-2 cursor-pointer transition-colors
        ${isVisible ? "bg-[#24283b]" : "hover:bg-[#1f2335]"}
      `}
    >
      {/* Status indicator */}
      <div
        className="w-2 h-2 rounded-full shrink-0"
        style={{
          backgroundColor: statusProps.color,
          boxShadow: statusProps.glow ? `0 0 6px ${statusProps.color}` : undefined,
          animation: statusProps.pulse ? "pulse 2s ease-in-out infinite" : undefined,
        }}
        title={statusText}
      />

      {/* Agent name */}
      <span className={`flex-1 text-sm truncate ${isVisible ? "text-[#c0caf5]" : "text-[#a9b1d6]"}`}>
        {agent.name}
      </span>

      {/* Visibility indicator */}
      <div
        className={`p-1 rounded transition-colors ${
          isVisible ? "text-[#7aa2f7]" : "text-[#565f89]"
        }`}
        title={isVisible ? "Visible in grid" : "Hidden from grid"}
      >
        <svg
          xmlns="http://www.w3.org/2000/svg"
          viewBox="0 0 16 16"
          fill="currentColor"
          className="w-3.5 h-3.5"
        >
          {isVisible ? (
            // Eye open icon
            <path d="M8 3.5c-2.9 0-5.3 1.8-6.3 4.5 1 2.7 3.4 4.5 6.3 4.5s5.3-1.8 6.3-4.5c-1-2.7-3.4-4.5-6.3-4.5zm0 7.5a3 3 0 1 1 0-6 3 3 0 0 1 0 6z" />
          ) : (
            // Eye closed icon
            <path d="M2.22 2.22a.75.75 0 0 1 1.06 0l10.5 10.5a.75.75 0 1 1-1.06 1.06L2.22 3.28a.75.75 0 0 1 0-1.06zM4.5 6.56l1.15 1.15a3 3 0 0 0 3.64 3.64l1.15 1.15A7.46 7.46 0 0 1 8 13c-2.9 0-5.3-1.8-6.3-4.5.35-.95.88-1.8 1.55-2.49l.75-.95zM8 3c.73 0 1.43.1 2.1.29L8.96 4.43A7.46 7.46 0 0 0 8 4.5c-.73 0-1.43.1-2.1.29l1.15 1.15A3 3 0 0 1 11 9.03l1.55 1.55c.67-.69 1.2-1.54 1.55-2.49C13.1 5.42 10.7 3.62 7.8 3.62z" />
          )}
        </svg>
      </div>

      {/* Stop button */}
      {isStoppable && (
        <button
          onClick={handleStop}
          className="p-1 rounded hover:bg-[#3b4261] text-[#565f89] hover:text-[#f7768e] transition-colors"
          title="Stop agent"
        >
          <svg
            xmlns="http://www.w3.org/2000/svg"
            viewBox="0 0 16 16"
            fill="currentColor"
            className="w-3.5 h-3.5"
          >
            <rect x="4" y="4" width="8" height="8" rx="1" />
          </svg>
        </button>
      )}
    </div>
  );
}

/** Form data for agent creation */
interface AgentFormData {
  name: string;
  model: string;
  workingDir: string;
}

/** Agent creation form component */
function AgentCreationForm({
  formData,
  onFormChange,
  onSpawn,
  onCancel,
}: {
  formData: AgentFormData;
  onFormChange: (data: AgentFormData) => void;
  onSpawn: () => void;
  onCancel: () => void;
}) {
  const inputClass =
    "w-full bg-[#1a1b26] border border-[#3b4261] rounded px-2 py-1.5 text-sm text-[#c0caf5] focus:border-[#7aa2f7] focus:outline-none";
  const labelClass = "block text-xs text-[#a9b1d6] mb-1";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSpawn();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-[#24283b] border-b border-[#3b4261] p-3">
      {/* Name input */}
      <div className="mb-3">
        <label htmlFor="agent-name" className={labelClass}>Name</label>
        <input
          id="agent-name"
          type="text"
          value={formData.name}
          onChange={(e) => onFormChange({ ...formData, name: e.target.value })}
          placeholder="Auto-generated if empty"
          className={inputClass}
          autoFocus
        />
      </div>

      {/* Model selector */}
      <div className="mb-3">
        <label htmlFor="agent-model" className={labelClass}>Model</label>
        <select
          id="agent-model"
          value={formData.model}
          onChange={(e) => onFormChange({ ...formData, model: e.target.value })}
          className={inputClass}
        >
          <option value="sonnet">Sonnet</option>
          <option value="opus">Opus</option>
          <option value="haiku">Haiku</option>
        </select>
      </div>

      {/* Working directory input */}
      <div className="mb-3">
        <label htmlFor="agent-workdir" className={labelClass}>Working Directory</label>
        <input
          id="agent-workdir"
          type="text"
          value={formData.workingDir}
          onChange={(e) => onFormChange({ ...formData, workingDir: e.target.value })}
          placeholder="."
          className={inputClass}
        />
      </div>

      {/* Action buttons */}
      <div className="flex gap-2">
        <button
          type="button"
          onClick={onCancel}
          className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-[#3b4261] text-[#c0caf5] rounded hover:bg-[#414868] transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-[#7aa2f7] text-[#1a1b26] rounded hover:bg-[#89b4fa] transition-colors"
        >
          Spawn
        </button>
      </div>
    </form>
  );
}

/**
 * Left sidebar for agent orchestration.
 */
export function OrchestratorPanel({ className = "" }: OrchestratorPanelProps) {
  const agents = useAgentStore((state) => state.agents);
  const visibleAgentIds = useAgentStore((state) => state.visibleAgentIds);
  const spawnAgent = useAgentStore((state) => state.spawnAgent);
  // Filter agents waiting for permission directly from state
  const agentsNeedingInput = useAgentStore((state) =>
    Array.from(state.agents.values()).filter(
      (a) => a.status === "waiting_for_permission"
    )
  );

  // Form state
  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<AgentFormData>({
    name: "",
    model: "sonnet",
    workingDir: ".",
  });

  const agentList = Array.from(agents.values());
  const hasAgents = agentList.length > 0;

  // Count running agents for badge
  const runningCount = agentList.filter((a) => {
    const status = getStatusText(a.status);
    return status === "running" || status === "busy" || status === "starting";
  }).length;

  const handleSpawn = () => {
    const timestamp = new Date().toISOString().slice(11, 19).replace(/:/g, "");
    const name = formData.name.trim() || `Agent-${timestamp}`;
    // Let errors propagate to store's lastError handling (displays error toast)
    spawnAgent(name, {
      working_dir: formData.workingDir || ".",
      model: formData.model,
    });
    // Reset form
    setShowForm(false);
    setFormData({ name: "", model: "sonnet", workingDir: "." });
  };

  const handleCancel = () => {
    setShowForm(false);
    setFormData({ name: "", model: "sonnet", workingDir: "." });
  };

  return (
    <div className={`flex flex-col h-full bg-[#1a1b26] border-r border-[#3b4261] ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-[#3b4261] shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[#c0caf5]">
            Agents
            {runningCount > 0 && (
              <span className="ml-2 px-1.5 py-0.5 text-xs bg-[#9ece6a] text-[#1a1b26] rounded-full">
                {runningCount}
              </span>
            )}
          </h2>
          {agentsNeedingInput.length > 0 && (
            <span className="px-2 py-0.5 rounded text-xs bg-[#e0af68]/20 text-[#e0af68]">
              {agentsNeedingInput.length} needs input
            </span>
          )}
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-2.5 py-1 text-xs font-medium bg-[#7aa2f7] text-[#1a1b26] rounded hover:bg-[#89b4fa] transition-colors"
        >
          + New
        </button>
      </div>

      {/* Agent creation form */}
      {showForm && (
        <AgentCreationForm
          formData={formData}
          onFormChange={setFormData}
          onSpawn={handleSpawn}
          onCancel={handleCancel}
        />
      )}

      {/* Agent list */}
      <div className="flex-1 overflow-y-auto">
        {hasAgents ? (
          <div className="py-1">
            {agentList.map((agent) => (
              <AgentListItem
                key={agent.id}
                agent={agent}
                isVisible={visibleAgentIds.includes(agent.id)}
              />
            ))}
          </div>
        ) : (
          <div className="flex flex-col items-center justify-center h-full px-4 text-center">
            <svg
              xmlns="http://www.w3.org/2000/svg"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="1.5"
              className="w-10 h-10 text-[#3b4261] mb-3"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 9h6" />
              <path d="M12 9v6" />
            </svg>
            <p className="text-sm text-[#565f89] mb-1">No agents yet</p>
            <p className="text-xs text-[#3b4261]">
              Click "+ New" to create an agent
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default OrchestratorPanel;

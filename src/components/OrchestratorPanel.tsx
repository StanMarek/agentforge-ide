/**
 * OrchestratorPanel - Left sidebar for agent management.
 *
 * Features:
 * - Header with "Agents" title, running count badge, and "New Agent" button
 * - Collapsible agent creation form with name, model, and working directory inputs
 * - Rich agent list items with status dot, name, status label, and stop button
 * - Empty state message when no agents exist
 *
 * Uses v3 warm muted palette.
 */

import { useState } from "react";
import { useAgentStore } from "../stores/agentStore";
import { getStatusProps, getStatusText, getStatusLabel } from "../utils/agentStatus";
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
  const statusLabel = getStatusLabel(agent.status);
  const isStoppable = statusText === "running" || statusText === "busy" || statusText === "starting" || statusText === "working";
  const isActive = isStoppable || statusText === "waiting_for_permission";

  const handleStop = async (e: React.MouseEvent) => {
    e.stopPropagation();
    try {
      await stopAgent(agent.id);
    } catch {
      // Error is already set in agentStore.lastError
    }
  };

  const handleToggleVisibility = () => {
    toggleAgentVisibility(agent.id);
  };

  return (
    <div
      onClick={handleToggleVisibility}
      className={`
        flex items-center gap-2.5 px-3 py-2.5 cursor-pointer transition-colors border-l-2
        ${isVisible
          ? "bg-[#1c1c1c] border-l-[#c9775a]"
          : "border-l-transparent hover:bg-[#1c1c1c]/50"
        }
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
      />

      {/* Name + status */}
      <div className="flex-1 min-w-0">
        <div className={`text-sm truncate ${isVisible ? "text-[#e0e0e0]" : "text-[#a0a0a0]"}`}>
          {agent.name}
        </div>
        <div
          className="text-[10px] mt-0.5"
          style={{ color: isActive ? statusProps.color : "#606060" }}
        >
          {statusLabel}
        </div>
      </div>

      {/* Stop button */}
      {isStoppable && (
        <button
          onClick={handleStop}
          className="px-2 py-0.5 rounded text-[10px] font-medium text-[#c06060] bg-[#c06060]/10 hover:bg-[#c06060]/20 transition-colors shrink-0"
          title="Stop agent"
        >
          Stop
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
    "w-full bg-[#161616] border border-[#303030] rounded px-2 py-1.5 text-sm text-[#e0e0e0] focus:border-[#c9775a] focus:outline-none";
  const labelClass = "block text-xs text-[#a0a0a0] mb-1";

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    onSpawn();
  };

  return (
    <form onSubmit={handleSubmit} className="bg-[#1c1c1c] border-b border-[#303030] p-3">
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
          className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-[#242424] text-[#a0a0a0] rounded hover:bg-[#2a2a2a] transition-colors"
        >
          Cancel
        </button>
        <button
          type="submit"
          className="flex-1 px-2.5 py-1.5 text-xs font-medium bg-[#c9775a] text-white rounded hover:bg-[#d8907a] transition-colors"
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
    return status === "running" || status === "busy" || status === "starting" || status === "working";
  }).length;

  const handleSpawn = () => {
    const timestamp = new Date().toISOString().slice(11, 19).replace(/:/g, "");
    const name = formData.name.trim() || `Agent-${timestamp}`;
    spawnAgent(name, {
      working_dir: formData.workingDir || ".",
      model: formData.model,
    });
    setShowForm(false);
    setFormData({ name: "", model: "sonnet", workingDir: "." });
  };

  const handleCancel = () => {
    setShowForm(false);
    setFormData({ name: "", model: "sonnet", workingDir: "." });
  };

  return (
    <div className={`flex flex-col h-full bg-[#161616] border-r border-[#303030] ${className}`}>
      {/* Header */}
      <div className="flex items-center justify-between px-3 py-3 border-b border-[#303030] shrink-0">
        <div className="flex items-center gap-2">
          <h2 className="text-sm font-semibold text-[#e0e0e0]">Agents</h2>
          {runningCount > 0 && (
            <span className="px-1.5 py-0.5 text-[10px] font-medium bg-[#5a9a50] text-white rounded-full">
              {runningCount} active
            </span>
          )}
        </div>
        <button
          onClick={() => setShowForm(!showForm)}
          className="px-2.5 py-1 text-xs font-medium bg-[#c9775a] text-white rounded hover:bg-[#d8907a] transition-colors"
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
              className="w-10 h-10 text-[#303030] mb-3"
            >
              <rect x="3" y="3" width="18" height="18" rx="2" />
              <path d="M9 9h6" />
              <path d="M12 9v6" />
            </svg>
            <p className="text-sm text-[#606060] mb-1">No agents yet</p>
            <p className="text-xs text-[#404040]">
              Click "+ New" to create an agent
            </p>
          </div>
        )}
      </div>
    </div>
  );
}

export default OrchestratorPanel;

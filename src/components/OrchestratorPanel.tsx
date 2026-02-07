/**
 * OrchestratorPanel - Left sidebar for agent management.
 *
 * Features:
 * - Header with "Agents" title, running count badge, "Stop All", and "New Agent" button
 * - Collapsible agent creation form with name, model, and working directory inputs
 * - Grouped agent sections: "Needs Input", "Working", and "Other"
 * - Rich agent cards with status badge, name, status label, time, and stop button
 * - Empty state message when no agents exist
 *
 * Uses v3 warm muted palette.
 */

import { useState, useMemo } from "react";
import { useAgentStore } from "../stores/agentStore";
import { getStatusCategory } from "../utils/agentStatus";
import type { AgentInfo } from "../types/agent";
import { AgentCard } from "./orchestrator/AgentCard";

export interface OrchestratorPanelProps {
  className?: string;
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

/** Section header for grouped agent lists */
function SectionHeader({
  label,
  count,
  color,
}: {
  label: string;
  count: number;
  color: string;
}) {
  return (
    <div className="flex items-center gap-2 px-3 py-1.5">
      <div className="w-1.5 h-1.5 rounded-full" style={{ backgroundColor: color }} />
      <span className="text-[10px] uppercase tracking-wide font-medium" style={{ color }}>
        {label}
      </span>
      <span className="text-[10px] text-[#606060]">({count})</span>
    </div>
  );
}

export function OrchestratorPanel({ className = "" }: OrchestratorPanelProps) {
  const agents = useAgentStore((state) => state.agents);
  const visibleAgentIds = useAgentStore((state) => state.visibleAgentIds);
  const spawnAgent = useAgentStore((state) => state.spawnAgent);
  const stopAgent = useAgentStore((state) => state.stopAgent);
  const stopAllAgents = useAgentStore((state) => state.stopAllAgents);
  const toggleAgentVisibility = useAgentStore((state) => state.toggleAgentVisibility);

  const [showForm, setShowForm] = useState(false);
  const [formData, setFormData] = useState<AgentFormData>({
    name: "",
    model: "sonnet",
    workingDir: ".",
  });

  // Group agents by status category
  const grouped = useMemo(() => {
    const needsInput: AgentInfo[] = [];
    const working: AgentInfo[] = [];
    const other: AgentInfo[] = [];

    for (const agent of agents.values()) {
      const category = getStatusCategory(agent.status);
      if (category === "needs_input") needsInput.push(agent);
      else if (category === "working") working.push(agent);
      else other.push(agent);
    }

    return { needsInput, working, other };
  }, [agents]);

  const hasAgents = agents.size > 0;

  const runningCount = grouped.working.length + grouped.needsInput.length;

  const handleSpawn = () => {
    const timestamp = new Date().toISOString().slice(11, 19).replace(/:/g, "");
    const name = formData.name.trim() || `Agent-${timestamp}`;
    spawnAgent(name, {
      working_dir: formData.workingDir || ".",
      model: formData.model,
    }).catch((err) => {
      console.error("[OrchestratorPanel] Failed to spawn agent:", err);
    });
    setShowForm(false);
    setFormData({ name: "", model: "sonnet", workingDir: "." });
  };

  const handleCancel = () => {
    setShowForm(false);
    setFormData({ name: "", model: "sonnet", workingDir: "." });
  };

  const handleStopAll = async () => {
    try {
      await stopAllAgents();
    } catch (err) {
      console.error("[OrchestratorPanel] Failed to stop all agents:", err);
    }
  };

  const handleStopAgent = async (agentId: string) => {
    try {
      await stopAgent(agentId);
    } catch (err) {
      console.error("[OrchestratorPanel] Failed to stop agent:", agentId, err);
    }
  };

  const renderAgentCard = (agent: AgentInfo, highlight = false) => (
    <AgentCard
      key={agent.id}
      agent={agent}
      isActive={visibleAgentIds.includes(agent.id)}
      highlight={highlight}
      onClick={() => toggleAgentVisibility(agent.id)}
      onStop={() => handleStopAgent(agent.id)}
    />
  );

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
        <div className="flex items-center gap-1.5">
          {runningCount > 0 && (
            <button
              onClick={handleStopAll}
              className="px-2 py-1 text-xs font-medium text-[#c06060] bg-[#c06060]/10 rounded hover:bg-[#c06060]/20 transition-colors"
              title="Stop all running agents"
            >
              Stop All
            </button>
          )}
          <button
            onClick={() => setShowForm(!showForm)}
            className="px-2.5 py-1 text-xs font-medium bg-[#c9775a] text-white rounded hover:bg-[#d8907a] transition-colors"
          >
            + New
          </button>
        </div>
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

      {/* Grouped agent list */}
      <div className="flex-1 overflow-y-auto">
        {hasAgents ? (
          <div className="py-1">
            {/* Needs Input section */}
            {grouped.needsInput.length > 0 && (
              <div className="mb-1">
                <SectionHeader label="Needs Input" count={grouped.needsInput.length} color="#c9775a" />
                {grouped.needsInput.map((a) => renderAgentCard(a, true))}
              </div>
            )}

            {/* Working section */}
            {grouped.working.length > 0 && (
              <div className="mb-1">
                <SectionHeader label="Working" count={grouped.working.length} color="#5a9a50" />
                {grouped.working.map((a) => renderAgentCard(a))}
              </div>
            )}

            {/* Other section (completed, stopped, idle, error) */}
            {grouped.other.length > 0 && (
              <div className="mb-1">
                <SectionHeader label="Other" count={grouped.other.length} color="#606060" />
                <div className="opacity-70">
                  {grouped.other.map((a) => renderAgentCard(a))}
                </div>
              </div>
            )}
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

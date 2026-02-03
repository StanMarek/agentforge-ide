/**
 * AgentTerminal - xterm.js terminal component with WebGL rendering.
 *
 * Wraps xterm.js with:
 * - WebGL addon for hardware-accelerated rendering (with canvas fallback)
 * - FitAddon for auto-sizing to container
 * - Tokyo Night theme
 * - Integration with agent output streaming
 */

import { useEffect, useRef, useCallback } from "react";
import { Terminal } from "@xterm/xterm";
import { FitAddon } from "@xterm/addon-fit";
import { WebglAddon } from "@xterm/addon-webgl";
import type { ITheme, ITerminalOptions } from "@xterm/xterm";
import { useAgentOutput, useAgentOutputBuffer } from "../hooks/useAgentOutput";
import { useAgentStore } from "../stores/agentStore";
import type { AgentId } from "../types/agent";

/** Tokyo Night color theme for xterm.js */
const TOKYO_NIGHT_THEME: ITheme = {
  background: "#1a1b26",
  foreground: "#a9b1d6",
  cursor: "#c0caf5",
  cursorAccent: "#1a1b26",
  selectionBackground: "#33467c",
  black: "#15161e",
  red: "#f7768e",
  green: "#9ece6a",
  yellow: "#e0af68",
  blue: "#7aa2f7",
  magenta: "#bb9af7",
  cyan: "#7dcfff",
  white: "#a9b1d6",
  brightBlack: "#414868",
  brightRed: "#f7768e",
  brightGreen: "#9ece6a",
  brightYellow: "#e0af68",
  brightBlue: "#7aa2f7",
  brightMagenta: "#bb9af7",
  brightCyan: "#7dcfff",
  brightWhite: "#c0caf5",
};

/** Terminal configuration options */
const TERMINAL_OPTIONS: ITerminalOptions = {
  cursorBlink: true,
  fontSize: 13,
  fontFamily: "'JetBrains Mono', Menlo, Monaco, 'Courier New', monospace",
  scrollback: 10000,
  theme: TOKYO_NIGHT_THEME,
  allowTransparency: false,
  convertEol: true,
};

/** Debounce delay for resize notifications to backend (ms) */
const RESIZE_DEBOUNCE_MS = 100;

export interface AgentTerminalProps {
  /** Agent ID to connect terminal to */
  agentId: AgentId;
  /** Optional CSS class for container */
  className?: string;
}

/**
 * Terminal component that displays agent output with WebGL rendering.
 *
 * Features:
 * - Auto-loads historical output buffer on mount
 * - Streams new output in real-time via useAgentOutput hook
 * - Auto-resizes to fit container using ResizeObserver
 * - Notifies backend of terminal size changes for PTY resize
 * - WebGL rendering with automatic canvas fallback
 */
export function AgentTerminal({ agentId, className = "" }: AgentTerminalProps) {
  // DOM container ref
  const containerRef = useRef<HTMLDivElement>(null);

  // xterm instance refs (using refs to persist across renders)
  const terminalRef = useRef<Terminal | null>(null);
  const fitAddonRef = useRef<FitAddon | null>(null);
  const webglAddonRef = useRef<WebglAddon | null>(null);
  const resizeObserverRef = useRef<ResizeObserver | null>(null);
  const resizeTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  // Track if terminal is mounted to prevent writes after unmount
  const isMountedRef = useRef(false);

  // Get store actions
  const resizeTerminal = useAgentStore((state) => state.resizeTerminal);
  const finalizeAgentSpawn = useAgentStore((state) => state.finalizeAgentSpawn);

  // Track if agent spawn has been finalized for this terminal
  const isSpawnFinalizedRef = useRef(false);

  // Get historical buffer (called once on mount effect)
  const historicalBuffer = useAgentOutputBuffer(agentId);

  // Handle terminal resize with debounced backend notification
  const handleResize = useCallback(() => {
    const terminal = terminalRef.current;
    const fitAddon = fitAddonRef.current;

    if (!terminal || !fitAddon || !isMountedRef.current) {
      return;
    }

    try {
      // Fit terminal to container
      fitAddon.fit();

      // Clear existing timeout
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
      }

      // Debounce backend notification
      resizeTimeoutRef.current = setTimeout(() => {
        if (isMountedRef.current && terminal) {
          const { cols, rows } = terminal;
          resizeTerminal(agentId, { cols, rows }).catch((err) => {
            if (isMountedRef.current) {
              console.error(
                `[AgentTerminal] Failed to resize terminal for ${agentId}:`,
                err
              );
              // Visual feedback: warn user that terminal size may be out of sync
              terminal.write(
                `\r\n\x1b[33m[Resize warning: terminal size may be out of sync]\x1b[0m\r\n`
              );
            }
          });
        }
      }, RESIZE_DEBOUNCE_MS);
    } catch (err) {
      console.error("[AgentTerminal] Fit error:", err);
    }
  }, [agentId, resizeTerminal]);

  // Initialize terminal on mount
  useEffect(() => {
    const container = containerRef.current;
    if (!container) {
      return;
    }

    isMountedRef.current = true;

    // Create terminal instance
    const terminal = new Terminal(TERMINAL_OPTIONS);
    terminalRef.current = terminal;

    // Create and load FitAddon (always)
    const fitAddon = new FitAddon();
    fitAddonRef.current = fitAddon;
    terminal.loadAddon(fitAddon);

    // Open terminal in container
    terminal.open(container);

    // Try to load WebGL addon (with fallback to canvas)
    try {
      const webglAddon = new WebglAddon();

      // Handle WebGL context loss
      webglAddon.onContextLoss(() => {
        console.warn("[AgentTerminal] WebGL context lost, disposing addon");
        webglAddon.dispose();
        webglAddonRef.current = null;
      });

      terminal.loadAddon(webglAddon);
      webglAddonRef.current = webglAddon;
      console.log("[AgentTerminal] WebGL addon loaded successfully");
    } catch (err) {
      console.warn(
        "[AgentTerminal] WebGL addon failed to load, using canvas renderer:",
        err
      );
    }

    // Set up input handler - forward keystrokes to backend PTY
    const inputDisposable = terminal.onData((data) => {
      if (isMountedRef.current) {
        // Use getState() to avoid stale closure issues
        useAgentStore
          .getState()
          .sendInput(agentId, data)
          .catch((err) => {
            // Only log and show feedback if still mounted (avoid race condition)
            if (isMountedRef.current) {
              console.error(
                `[AgentTerminal] Failed to send input for ${agentId}:`,
                err
              );
              // Visual feedback: show error in terminal so user knows input was lost
              terminal.write(
                `\r\n\x1b[31m[Input error: ${err instanceof Error ? err.message : "connection lost"}]\x1b[0m\r\n`
              );
            }
          });
      }
    });

    // Set up ResizeObserver for auto-fit
    const resizeObserver = new ResizeObserver(() => {
      // Use requestAnimationFrame to batch resize operations
      requestAnimationFrame(handleResize);
    });
    resizeObserverRef.current = resizeObserver;
    resizeObserver.observe(container);

    // Wait for layout stability: dimensions stable across 2 consecutive frames
    const waitForStableLayout = (): Promise<void> => {
      return new Promise((resolve) => {
        let lastWidth = 0;
        let lastHeight = 0;
        let stableCount = 0;

        const checkStability = () => {
          if (!isMountedRef.current || !containerRef.current) {
            resolve();
            return;
          }

          const { clientWidth, clientHeight } = containerRef.current;

          if (
            clientWidth === lastWidth &&
            clientHeight === lastHeight &&
            clientWidth > 0 &&
            clientHeight > 0
          ) {
            stableCount++;
            if (stableCount >= 2) {
              resolve();
              return;
            }
          } else {
            stableCount = 0;
          }

          lastWidth = clientWidth;
          lastHeight = clientHeight;
          requestAnimationFrame(checkStability);
        };

        requestAnimationFrame(checkStability);
      });
    };

    // Initialize terminal after layout is stable
    const initTerminal = async () => {
      if (!isMountedRef.current) return;

      await waitForStableLayout();
      if (!isMountedRef.current) return;

      const fitAddon = fitAddonRef.current;
      const terminal = terminalRef.current;

      if (!fitAddon || !terminal) {
        console.error("[AgentTerminal] Terminal or FitAddon not available");
        return;
      }

      try {
        fitAddon.fit();
        const { cols, rows } = terminal;
        console.log(
          `[AgentTerminal] Finalizing spawn with ${cols}x${rows} for ${agentId}`
        );

        // Write historical buffer if any (shouldn't be any for fresh agents)
        if (historicalBuffer && historicalBuffer.length > 0) {
          terminal.write(historicalBuffer);
        }

        // Finalize the agent spawn with actual terminal dimensions.
        // This creates the PTY and spawns the process with correct size.
        // Output streaming starts automatically after spawn.
        if (!isSpawnFinalizedRef.current) {
          isSpawnFinalizedRef.current = true;
          await finalizeAgentSpawn(agentId, cols, rows);
          console.log(`[AgentTerminal] Agent spawn finalized for ${agentId}`);
        }
      } catch (err) {
        if (isMountedRef.current) {
          console.error(`[AgentTerminal] Init error for ${agentId}:`, err);
        }
      }
    };

    initTerminal();

    // Cleanup on unmount
    return () => {
      isMountedRef.current = false;

      // Dispose input handler
      inputDisposable.dispose();

      // Clear resize timeout
      if (resizeTimeoutRef.current) {
        clearTimeout(resizeTimeoutRef.current);
        resizeTimeoutRef.current = null;
      }

      // Disconnect ResizeObserver
      if (resizeObserverRef.current) {
        resizeObserverRef.current.disconnect();
        resizeObserverRef.current = null;
      }

      // Dispose WebGL addon
      if (webglAddonRef.current) {
        webglAddonRef.current.dispose();
        webglAddonRef.current = null;
      }

      // Dispose FitAddon
      if (fitAddonRef.current) {
        fitAddonRef.current.dispose();
        fitAddonRef.current = null;
      }

      // Dispose terminal
      if (terminalRef.current) {
        terminalRef.current.dispose();
        terminalRef.current = null;
      }
    };
    // Note: historicalBuffer excluded from deps intentionally - only want to write on mount
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [agentId, handleResize, finalizeAgentSpawn]);

  // Subscribe to real-time output
  useAgentOutput(agentId, (data) => {
    const terminal = terminalRef.current;
    if (terminal && isMountedRef.current) {
      terminal.write(data);
    }
  });

  return (
    <div
      ref={containerRef}
      className={`w-full h-full overflow-hidden ${className}`}
      style={{ backgroundColor: TOKYO_NIGHT_THEME.background }}
    />
  );
}

export default AgentTerminal;

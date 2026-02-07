//! Agent lifecycle management.
//!
//! Handles spawning, stopping, and I/O routing for Claude Code agents.
//!
//! Two process modes are supported:
//! - **Terminal mode**: Uses PTY for full terminal emulation (xterm.js compatible)
//! - **JSON mode**: Uses piped stdin/stdout for streaming JSON (no TTY)

use std::collections::HashMap;
use std::io::{Read, Write};
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::Arc;
use std::time::{Duration, Instant};

use chrono::{DateTime, Utc};
use portable_pty::{Child, CommandBuilder, MasterPty, PtySize, native_pty_system};
use thiserror::Error;
use tokio::io::{AsyncBufReadExt, AsyncWriteExt, BufReader};
use tokio::sync::{Mutex, RwLock};
use uuid::Uuid;

use super::session::Session;

/// Event payload for agent output.
#[derive(Clone, Debug, serde::Serialize)]
pub struct AgentOutputPayload {
    pub agent_id: Uuid,
    pub data: Vec<u8>,
}

/// Event payload for agent stopped.
#[derive(Clone, Debug, serde::Serialize)]
pub struct AgentStoppedPayload {
    pub agent_id: Uuid,
}

/// Event payload for agent spawned.
#[derive(Clone, Debug, serde::Serialize)]
pub struct AgentSpawnedPayload {
    pub agent_id: Uuid,
    pub name: String,
}

/// Event payload for agent restarted.
#[derive(Clone, Debug, serde::Serialize)]
pub struct AgentRestartedPayload {
    pub old_agent_id: Uuid,
    pub new_agent_id: Uuid,
    pub name: String,
}

/// Errors that can occur during agent operations.
#[derive(Debug, Error)]
pub enum AgentError {
    #[error("Agent not found: {0}")]
    NotFound(Uuid),

    #[error("Failed to spawn agent: {0}")]
    SpawnFailed(String),

    #[error("PTY error: {0}")]
    PtyError(String),

    #[error("I/O error: {0}")]
    IoError(#[from] std::io::Error),
}

/// Status of an agent instance.
#[derive(Debug, Clone, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum AgentStatus {
    /// Agent is ready but not actively processing.
    Idle,
    /// Agent is starting up.
    Starting,
    /// Agent is running and ready (terminal mode).
    Running,
    /// Agent is actively processing (terminal mode).
    Busy,
    /// Agent is working on a task (JSON mode).
    Working,
    /// Agent is waiting for permission approval (JSON mode).
    WaitingForPermission,
    /// Agent is stopping.
    Stopping,
    /// Agent has stopped.
    Stopped,
    /// Agent session completed successfully (JSON mode).
    Completed,
    /// Agent encountered an error.
    Error(String),
}

/// Thread-safe wrapper for PTY master handle.
///
/// Stores the PTY master and writer separately for independent access.
/// The reader is obtained via `clone_reader()` on the master.
pub struct PtyHandle {
    master: Mutex<Box<dyn MasterPty + Send>>,
    writer: Mutex<Option<Box<dyn Write + Send>>>,
}

impl PtyHandle {
    /// Create a new PTY handle wrapper.
    /// Takes ownership of the master and extracts the writer.
    pub fn new(master: Box<dyn MasterPty + Send>) -> Result<Self, String> {
        let writer = master.take_writer().map_err(|e| e.to_string())?;
        Ok(Self {
            master: Mutex::new(master),
            writer: Mutex::new(Some(writer)),
        })
    }

    /// Get access to the underlying PTY master (for resize, reader cloning).
    pub async fn master(&self) -> tokio::sync::MutexGuard<'_, Box<dyn MasterPty + Send>> {
        self.master.lock().await
    }

    /// Write data to the PTY.
    pub async fn write(&self, data: &[u8]) -> std::io::Result<()> {
        let mut writer_guard = self.writer.lock().await;
        if let Some(ref mut writer) = *writer_guard {
            writer.write_all(data)?;
            writer.flush()?;
            Ok(())
        } else {
            Err(std::io::Error::other("PTY writer not available"))
        }
    }

    /// Resize the PTY.
    pub async fn resize(&self, size: PtySize) -> Result<(), String> {
        let master = self.master.lock().await;
        master.resize(size).map_err(|e| e.to_string())
    }

    /// Clone a reader from the PTY master.
    pub async fn clone_reader(&self) -> Result<Box<dyn Read + Send>, String> {
        let master = self.master.lock().await;
        master.try_clone_reader().map_err(|e| e.to_string())
    }
}

impl std::fmt::Debug for PtyHandle {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("PtyHandle").finish_non_exhaustive()
    }
}

/// Thread-safe wrapper for piped process I/O (JSON mode).
///
/// Uses tokio async I/O instead of PTY for non-terminal interaction.
/// This prevents Claude Code from detecting a TTY and launching its TUI.
/// Owns the tokio `Child` to prevent zombie processes and allow proper cleanup.
pub struct PipedHandle {
    stdin: Mutex<Option<tokio::process::ChildStdin>>,
    child: Mutex<tokio::process::Child>,
    process_id: Option<u32>,
}

impl PipedHandle {
    /// Create a new piped handle from a tokio child process.
    /// Takes ownership of the child to ensure proper lifecycle management.
    pub fn new(mut child: tokio::process::Child) -> Self {
        let stdin = child.stdin.take();
        let process_id = child.id();
        Self {
            stdin: Mutex::new(stdin),
            child: Mutex::new(child),
            process_id,
        }
    }

    /// Write data to the process stdin.
    pub async fn write(&self, data: &[u8]) -> std::io::Result<()> {
        let mut stdin_guard = self.stdin.lock().await;
        if let Some(ref mut stdin) = *stdin_guard {
            stdin.write_all(data).await?;
            stdin.flush().await?;
            Ok(())
        } else {
            Err(std::io::Error::other("Stdin not available"))
        }
    }

    /// Get the process ID.
    pub fn process_id(&self) -> Option<u32> {
        self.process_id
    }

    /// Close stdin to signal EOF to the child process.
    pub async fn close_stdin(&self) {
        let mut stdin_guard = self.stdin.lock().await;
        *stdin_guard = None;
    }

    /// Kill the child process.
    pub async fn kill(&self) -> std::io::Result<()> {
        let mut child = self.child.lock().await;
        child.kill().await
    }

    /// Wait for the child process to exit.
    pub async fn wait(&self) -> std::io::Result<std::process::ExitStatus> {
        let mut child = self.child.lock().await;
        child.wait().await
    }

    /// Try to check if the child has exited without blocking.
    pub async fn try_wait(&self) -> std::io::Result<Option<std::process::ExitStatus>> {
        let mut child = self.child.lock().await;
        child.try_wait()
    }
}

impl std::fmt::Debug for PipedHandle {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("PipedHandle")
            .field("process_id", &self.process_id)
            .finish_non_exhaustive()
    }
}

/// Thread-safe wrapper for PTY child process handle.
///
/// Child is Send but not Sync, so we wrap it in a Mutex
/// to allow safe concurrent access from multiple async tasks.
pub struct ChildHandle {
    inner: Mutex<Box<dyn Child + Send>>,
    /// Cached process ID for signaling without locking.
    process_id: Option<u32>,
}

impl ChildHandle {
    /// Create a new child handle wrapper.
    pub fn new(child: Box<dyn Child + Send>) -> Self {
        let process_id = child.process_id();
        Self {
            inner: Mutex::new(child),
            process_id,
        }
    }

    /// Get the process ID (cached, no lock required).
    pub fn process_id(&self) -> Option<u32> {
        self.process_id
    }

    /// Get access to the underlying child process.
    pub async fn lock(&self) -> tokio::sync::MutexGuard<'_, Box<dyn Child + Send>> {
        self.inner.lock().await
    }
}

impl std::fmt::Debug for ChildHandle {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("ChildHandle")
            .field("process_id", &self.process_id)
            .finish_non_exhaustive()
    }
}

/// Handle to a running agent.
#[derive(Debug)]
pub struct AgentHandle {
    /// Unique identifier for this agent.
    pub id: Uuid,
    /// Human-readable name.
    pub name: String,
    /// Current status.
    pub status: AgentStatus,
    /// Associated session for persistence.
    pub session: Session,
    /// The agent's PTY process handle (Terminal mode only).
    pub process: Option<Arc<ChildHandle>>,
    /// PTY master handle for I/O (Terminal mode only).
    pub pty_master: Option<Arc<PtyHandle>>,
    /// Piped process handle for I/O (JSON mode only).
    pub piped_handle: Option<Arc<PipedHandle>>,
    /// Claude Code session ID for --resume functionality.
    pub claude_session_id: Option<String>,
    /// Path to the agent's assigned worktree.
    pub worktree_path: Option<PathBuf>,
    /// When this agent was created.
    pub created_at: DateTime<Utc>,
    /// Configuration used to spawn this agent.
    pub config: AgentConfig,
    /// Pending permission denials (JSON mode).
    pub pending_permissions: Vec<super::events::PermissionDenial>,
    /// Session statistics from result event (JSON mode).
    pub session_stats: Option<super::events::SessionStats>,
}

/// Output mode for agent communication.
#[derive(Debug, Clone, Default, PartialEq, Eq, serde::Serialize, serde::Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum OutputMode {
    /// Terminal mode - raw PTY output with full terminal emulation.
    Terminal,
    /// JSON mode - structured stream-json output (default).
    #[default]
    Json,
}

/// Configuration for spawning a new agent.
#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct AgentConfig {
    /// Working directory for the agent.
    pub working_dir: PathBuf,
    /// Claude model to use ("sonnet", "opus", "haiku").
    pub model: Option<String>,
    /// Maximum number of agentic turns before stopping.
    pub max_turns: Option<u32>,
    /// Tools the agent is allowed to use.
    #[serde(default)]
    pub allowed_tools: Vec<String>,
    /// Custom system prompt to prepend.
    pub system_prompt: Option<String>,
    /// Environment variables to set.
    #[serde(default)]
    pub env: HashMap<String, String>,
    /// Initial terminal size (cols, rows).
    #[serde(default = "default_terminal_size")]
    pub terminal_size: (u16, u16),
    /// Initial prompt to send to the agent.
    pub initial_prompt: Option<String>,
    /// Output mode: terminal or json (defaults to json).
    #[serde(default)]
    pub output_mode: OutputMode,
    /// Skip permission prompts (defaults to true for IDE workflow).
    #[serde(default = "default_skip_permissions")]
    pub dangerously_skip_permissions: bool,
}

fn default_terminal_size() -> (u16, u16) {
    (120, 40)
}

fn default_skip_permissions() -> bool {
    true
}

impl Default for AgentConfig {
    fn default() -> Self {
        Self {
            working_dir: PathBuf::from("."),
            model: Some("opus".to_string()),
            max_turns: None,
            allowed_tools: Vec::new(),
            system_prompt: None,
            env: HashMap::new(),
            terminal_size: default_terminal_size(),
            initial_prompt: None,
            output_mode: OutputMode::default(),
            dangerously_skip_permissions: default_skip_permissions(),
        }
    }
}

/// Manages all active agent instances.
pub struct AgentManager {
    agents: Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
    app_handle: Arc<RwLock<Option<tauri::AppHandle>>>,
}

// Manual Debug impl since AgentHandle contains non-Debug types
impl std::fmt::Debug for AgentManager {
    fn fmt(&self, f: &mut std::fmt::Formatter<'_>) -> std::fmt::Result {
        f.debug_struct("AgentManager")
            .field("agents", &"Arc<RwLock<HashMap<...>>>")
            .field("app_handle", &"Arc<RwLock<Option<AppHandle>>>")
            .finish()
    }
}

impl Default for AgentManager {
    fn default() -> Self {
        Self::new()
    }
}

impl AgentManager {
    /// Create a new agent manager.
    pub fn new() -> Self {
        Self {
            agents: Arc::new(RwLock::new(HashMap::new())),
            app_handle: Arc::new(RwLock::new(None)),
        }
    }

    /// Set the Tauri app handle for event emission.
    pub async fn set_app_handle(&self, handle: tauri::AppHandle) {
        let mut app_handle = self.app_handle.write().await;
        *app_handle = Some(handle);
    }

    /// Spawn a new agent with the given name and configuration.
    pub async fn spawn_agent(&self, name: String, config: AgentConfig) -> Result<Uuid, AgentError> {
        let id = Uuid::new_v4();
        let session = Session::new(id, name.clone());

        // Save output_mode before config is potentially moved
        let output_mode = config.output_mode.clone();

        // Spawn differently based on output mode:
        // - Terminal mode: Use PTY for xterm.js compatibility
        // - JSON mode: Use piped stdin/stdout to prevent TUI
        let handle = match output_mode {
            OutputMode::Terminal => {
                self.spawn_terminal_agent(id, name.clone(), session, config)
                    .await?
            }
            OutputMode::Json => {
                self.spawn_json_agent(id, name.clone(), session, config)
                    .await?
            }
        };

        {
            let mut agents = self.agents.write().await;
            agents.insert(id, handle);
        }

        // Emit agent:spawned event
        {
            let handle_guard = self.app_handle.read().await;
            if let Some(ref handle) = *handle_guard {
                use tauri::Emitter;
                if let Err(e) = handle.emit(
                    "agent:spawned",
                    AgentSpawnedPayload {
                        agent_id: id,
                        name: name.clone(),
                    },
                ) {
                    tracing::warn!(agent_id = %id, error = %e, "Failed to emit agent:spawned event");
                }
            }
        }

        tracing::info!(agent_id = %id, name = %name, mode = ?output_mode, "Agent spawned");
        Ok(id)
    }

    /// Spawn an agent in Terminal mode using PTY (for xterm.js compatibility).
    async fn spawn_terminal_agent(
        &self,
        id: Uuid,
        name: String,
        session: Session,
        config: AgentConfig,
    ) -> Result<AgentHandle, AgentError> {
        // Create PTY with configured size
        let pty_system = native_pty_system();
        let pty_pair = pty_system
            .openpty(PtySize {
                rows: config.terminal_size.1,
                cols: config.terminal_size.0,
                pixel_width: 0,
                pixel_height: 0,
            })
            .map_err(|e| AgentError::PtyError(e.to_string()))?;

        if config.dangerously_skip_permissions {
            tracing::warn!(agent_id = %id, "Spawning terminal agent with --dangerously-skip-permissions");
        }

        // Build Claude Code command for terminal mode (no JSON flags)
        let cmd = Self::build_terminal_command(&config);

        // Spawn child process in PTY slave
        let child = pty_pair
            .slave
            .spawn_command(cmd)
            .map_err(|e| AgentError::SpawnFailed(e.to_string()))?;

        // Explicitly drop the slave - keeping it open can prevent the child from receiving EOF
        drop(pty_pair.slave);

        // Wrap PTY master and child for thread-safe access
        let pty_handle = Arc::new(PtyHandle::new(pty_pair.master).map_err(AgentError::PtyError)?);
        let child_handle = Arc::new(ChildHandle::new(child));

        // Start PTY output reader
        self.start_output_reader(id, pty_handle.clone());

        Ok(AgentHandle {
            id,
            name,
            status: AgentStatus::Running,
            session,
            process: Some(child_handle),
            pty_master: Some(pty_handle),
            piped_handle: None,
            claude_session_id: None,
            worktree_path: Some(config.working_dir.clone()),
            created_at: Utc::now(),
            config,
            pending_permissions: Vec::new(),
            session_stats: None,
        })
    }

    /// Spawn an agent in JSON mode using piped stdin/stdout.
    ///
    /// This avoids PTY to prevent Claude Code from detecting a TTY and launching its TUI.
    async fn spawn_json_agent(
        &self,
        id: Uuid,
        name: String,
        session: Session,
        config: AgentConfig,
    ) -> Result<AgentHandle, AgentError> {
        // Build tokio command with piped I/O (no TTY)
        let mut cmd = tokio::process::Command::new("claude");

        // JSON streaming flags
        cmd.arg("--output-format").arg("stream-json");
        cmd.arg("--input-format").arg("stream-json");
        cmd.arg("--verbose");

        if config.dangerously_skip_permissions {
            tracing::warn!(agent_id = %id, "Spawning agent with --dangerously-skip-permissions");
            cmd.arg("--dangerously-skip-permissions");
        }

        // Optional configuration
        if let Some(ref model) = config.model {
            tracing::info!(agent_id = %id, model = %model, "Setting agent model");
            cmd.arg("--model").arg(model);
        }

        if let Some(max_turns) = config.max_turns {
            cmd.arg("--max-turns").arg(max_turns.to_string());
        }

        for tool in &config.allowed_tools {
            cmd.arg("--allowedTools").arg(tool);
        }

        if let Some(ref prompt) = config.system_prompt {
            cmd.arg("--system-prompt").arg(prompt);
        }

        // Set working directory and environment
        cmd.current_dir(&config.working_dir);
        for (key, value) in &config.env {
            cmd.env(key, value);
        }

        // Configure piped I/O (no TTY = no TUI)
        // stderr uses null to avoid pipe buffer deadlock if Claude writes >64KB
        cmd.stdin(Stdio::piped());
        cmd.stdout(Stdio::piped());
        cmd.stderr(Stdio::null());

        // Spawn the process
        let mut child = cmd
            .spawn()
            .map_err(|e| AgentError::SpawnFailed(e.to_string()))?;

        // Take stdout for reading before moving child
        let stdout = child
            .stdout
            .take()
            .ok_or_else(|| AgentError::SpawnFailed("Failed to capture stdout".to_string()))?;

        // Create piped handle (takes stdin)
        let piped_handle = Arc::new(PipedHandle::new(child));

        // Start JSON output reader for piped stdout
        self.start_piped_json_reader(id, stdout);

        // Send initial greeting message
        let init_message = serde_json::json!({
            "type": "user",
            "message": {
                "role": "user",
                "content": [{
                    "type": "text",
                    "text": "You are starting a new session. Wait for the user to give you a task. Respond with a brief greeting."
                }]
            }
        });
        let init_line = format!("{}\n", init_message);
        tracing::debug!(agent_id = %id, message = %init_line.trim(), "Sending initial JSON message");
        piped_handle
            .write(init_line.as_bytes())
            .await
            .map_err(|e| AgentError::SpawnFailed(format!("Failed to send initial message: {e}")))?;

        Ok(AgentHandle {
            id,
            name,
            status: AgentStatus::Running,
            session,
            process: None, // No PTY child handle for piped mode
            pty_master: None,
            piped_handle: Some(piped_handle),
            claude_session_id: None,
            worktree_path: Some(config.working_dir.clone()),
            created_at: Utc::now(),
            config,
            pending_permissions: Vec::new(),
            session_stats: None,
        })
    }

    /// Build the Claude Code command for Terminal mode (no JSON flags).
    fn build_terminal_command(config: &AgentConfig) -> CommandBuilder {
        let mut cmd = CommandBuilder::new("claude");

        if config.dangerously_skip_permissions {
            cmd.arg("--dangerously-skip-permissions");
        }

        // Terminal mode - just basic configuration, no streaming JSON flags
        if let Some(ref model) = config.model {
            cmd.arg("--model");
            cmd.arg(model);
        }

        if let Some(max_turns) = config.max_turns {
            cmd.arg("--max-turns");
            cmd.arg(max_turns.to_string());
        }

        for tool in &config.allowed_tools {
            cmd.arg("--allowedTools");
            cmd.arg(tool);
        }

        if let Some(ref prompt) = config.system_prompt {
            cmd.arg("--system-prompt");
            cmd.arg(prompt);
        }

        // Set working directory
        cmd.cwd(&config.working_dir);

        // Set environment variables
        for (key, value) in &config.env {
            cmd.env(key, value);
        }

        cmd
    }

    /// Start an async task to read PTY output and emit events to frontend.
    fn start_output_reader(&self, agent_id: Uuid, pty_handle: Arc<PtyHandle>) {
        let agents = Arc::clone(&self.agents);
        let app_handle = Arc::clone(&self.app_handle);

        tokio::spawn(async move {
            // Get a reader from the PTY master
            let reader = match pty_handle.clone_reader().await {
                Ok(reader) => reader,
                Err(e) => {
                    tracing::error!(agent_id = %agent_id, error = %e, "Failed to get PTY reader");
                    return;
                }
            };

            // Create channel for async communication from blocking reader
            let (tx, mut rx) = tokio::sync::mpsc::channel::<Vec<u8>>(64);

            // Spawn blocking thread to read from PTY (portable-pty is sync I/O)
            std::thread::spawn(move || {
                let mut reader = reader;
                let mut buf = [0u8; 4096];

                loop {
                    match reader.read(&mut buf) {
                        Ok(0) => break, // EOF
                        Ok(n) => {
                            if tx.blocking_send(buf[..n].to_vec()).is_err() {
                                tracing::debug!("PTY output channel closed, stopping reader");
                                break;
                            }
                        }
                        Err(e) => {
                            tracing::debug!(error = %e, "PTY read error (process likely exited)");
                            break;
                        }
                    }
                }
            });

            // Async receiver emits events to frontend
            while let Some(data) = rx.recv().await {
                let handle_guard = app_handle.read().await;
                if let Some(ref handle) = *handle_guard {
                    use tauri::Emitter;
                    if let Err(e) =
                        handle.emit("agent:output", AgentOutputPayload { agent_id, data })
                    {
                        tracing::warn!(agent_id = %agent_id, error = %e, "Failed to emit output event");
                    }
                }
            }

            // Update agent status when output stream ends
            {
                let mut agents_lock = agents.write().await;
                if let Some(agent) = agents_lock.get_mut(&agent_id)
                    && !matches!(agent.status, AgentStatus::Stopped | AgentStatus::Error(_))
                {
                    agent.status = AgentStatus::Stopped;
                    tracing::info!(agent_id = %agent_id, "Agent output stream ended, marked as stopped");
                }
            }

            // Emit stopped event
            {
                let handle_guard = app_handle.read().await;
                if let Some(ref handle) = *handle_guard {
                    use tauri::Emitter;
                    if let Err(e) = handle.emit("agent:stopped", AgentStoppedPayload { agent_id }) {
                        tracing::error!(agent_id = %agent_id, error = %e, "Failed to emit agent:stopped event");
                    }
                }
            }
        });
    }

    /// Start JSON output reader for piped stdout (JSON mode).
    ///
    /// Uses async tokio I/O instead of blocking PTY reads.
    fn start_piped_json_reader(&self, agent_id: Uuid, stdout: tokio::process::ChildStdout) {
        let agents = Arc::clone(&self.agents);
        let app_handle = Arc::clone(&self.app_handle);

        tokio::spawn(async move {
            let reader = BufReader::new(stdout);
            let mut lines = reader.lines();

            loop {
                match lines.next_line().await {
                    Ok(Some(line)) => {
                        if !line.is_empty() {
                            tracing::debug!(agent_id = %agent_id, raw_output = %line.chars().take(200).collect::<String>(), "Raw piped output");
                        }

                        let data = line.as_bytes().to_vec();
                        Self::emit_raw_output(&app_handle, agent_id, &data).await;

                        if !line.trim().is_empty() {
                            Self::process_json_line(&agents, &app_handle, agent_id, line.trim()).await;
                        }
                    }
                    Ok(None) => {
                        tracing::debug!(agent_id = %agent_id, "Piped stdout reader reached EOF");
                        break;
                    }
                    Err(e) => {
                        tracing::error!(agent_id = %agent_id, error = %e, "Piped stdout read error");
                        break;
                    }
                }
            }

            // Mark agent as stopped
            Self::mark_agent_stopped(&agents, &app_handle, agent_id).await;
        });
    }

    async fn emit_raw_output(
        app_handle: &Arc<RwLock<Option<tauri::AppHandle>>>,
        agent_id: Uuid,
        data: &[u8],
    ) {
        let handle_guard = app_handle.read().await;
        if let Some(ref handle) = *handle_guard {
            use tauri::Emitter;
            if let Err(e) = handle.emit(
                "agent:output",
                AgentOutputPayload {
                    agent_id,
                    data: data.to_vec(),
                },
            ) {
                tracing::warn!(agent_id = %agent_id, error = %e, "Failed to emit agent:output event");
            }
        }
    }

    async fn process_json_line(
        agents: &Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
        app_handle: &Arc<RwLock<Option<tauri::AppHandle>>>,
        agent_id: Uuid,
        line: &str,
    ) {
        use super::events::ClaudeEvent;

        let event: ClaudeEvent = match serde_json::from_str(line) {
            Ok(e) => e,
            Err(e) => {
                // Log at warn level for JSON-looking lines (potential format change)
                // Log at trace level for non-JSON output (expected for some CLI output)
                if line.starts_with('{') || line.starts_with('[') {
                    tracing::warn!(
                        agent_id = %agent_id,
                        error = %e,
                        line_preview = %line.chars().take(100).collect::<String>(),
                        "Failed to parse JSON line - possible format change"
                    );
                } else {
                    tracing::trace!(agent_id = %agent_id, "Non-JSON output line");
                }
                return;
            }
        };

        // Emit structured event
        Self::emit_claude_event(app_handle, agent_id, &event).await;

        // Update agent status based on event
        Self::update_status_from_event(agents, app_handle, agent_id, &event).await;
    }

    async fn emit_claude_event(
        app_handle: &Arc<RwLock<Option<tauri::AppHandle>>>,
        agent_id: Uuid,
        event: &super::events::ClaudeEvent,
    ) {
        let handle_guard = app_handle.read().await;
        if let Some(ref handle) = *handle_guard {
            use tauri::Emitter;
            if let Err(e) = handle.emit(
                "agent:event",
                super::events::AgentEventPayload {
                    agent_id,
                    event: event.clone(),
                },
            ) {
                tracing::warn!(agent_id = %agent_id, error = %e, "Failed to emit agent:event");
            }
        }
    }

    /// Update agent status based on Claude event.
    async fn update_status_from_event(
        agents: &Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
        app_handle: &Arc<RwLock<Option<tauri::AppHandle>>>,
        agent_id: Uuid,
        event: &super::events::ClaudeEvent,
    ) {
        use super::events::{ClaudeEvent, ResultSubtype, SystemEvent};

        match event {
            ClaudeEvent::System(sys) => {
                // Extract session_id from init event
                if let SystemEvent::Init { session_id, .. } = sys {
                    let mut agents_lock = agents.write().await;
                    if let Some(agent) = agents_lock.get_mut(&agent_id) {
                        agent.claude_session_id = Some(session_id.clone());
                        agent.status = AgentStatus::Running;
                    }
                    drop(agents_lock);
                    Self::emit_status_change(app_handle, agent_id, AgentStatus::Running, None)
                        .await;
                }
            }

            ClaudeEvent::Assistant(_) => {
                let should_emit = {
                    let mut agents_lock = agents.write().await;
                    if let Some(agent) = agents_lock.get_mut(&agent_id) {
                        if agent.status != AgentStatus::Working {
                            agent.status = AgentStatus::Working;
                            true
                        } else {
                            false
                        }
                    } else {
                        false
                    }
                }; // Lock released here in all paths
                if should_emit {
                    Self::emit_status_change(app_handle, agent_id, AgentStatus::Working, None)
                        .await;
                }
            }

            ClaudeEvent::User(_) => {
                // User events don't change status directly
                // Permission denials are confirmed in Result event
            }

            ClaudeEvent::Result(result) => {
                let mut agents_lock = agents.write().await;
                if let Some(agent) = agents_lock.get_mut(&agent_id) {
                    // Store session stats
                    agent.session_stats = Some(super::events::SessionStats {
                        duration_ms: result.duration_ms,
                        num_turns: result.num_turns,
                        total_cost_usd: result.total_cost_usd,
                        input_tokens: result.usage.as_ref().map(|u| u.input_tokens).unwrap_or(0),
                        output_tokens: result.usage.as_ref().map(|u| u.output_tokens).unwrap_or(0),
                    });

                    if !result.permission_denials.is_empty() {
                        agent.pending_permissions = result.permission_denials.clone();
                        agent.status = AgentStatus::WaitingForPermission;
                        drop(agents_lock);
                        Self::emit_status_change(
                            app_handle,
                            agent_id,
                            AgentStatus::WaitingForPermission,
                            Some(result.permission_denials.clone()),
                        )
                        .await;
                    } else {
                        let status = match result.subtype {
                            ResultSubtype::Success => AgentStatus::Completed,
                            ResultSubtype::Error => AgentStatus::Error(result.result.clone()),
                            ResultSubtype::Interrupted => AgentStatus::Stopped,
                        };
                        agent.status = status.clone();
                        drop(agents_lock);
                        Self::emit_status_change(app_handle, agent_id, status, None).await;
                    }
                }
            }
        }
    }

    /// Emit status change event to frontend.
    async fn emit_status_change(
        app_handle: &Arc<RwLock<Option<tauri::AppHandle>>>,
        agent_id: Uuid,
        status: AgentStatus,
        permission_denials: Option<Vec<super::events::PermissionDenial>>,
    ) {
        let handle_guard = app_handle.read().await;
        if let Some(ref handle) = *handle_guard {
            use tauri::Emitter;
            if let Err(e) = handle.emit(
                "agent:status-changed",
                super::events::StatusChangePayload {
                    agent_id,
                    status: status.clone(),
                    permission_denials,
                },
            ) {
                tracing::warn!(agent_id = %agent_id, status = ?status, error = %e, "Failed to emit agent:status-changed");
            }
        }
    }

    /// Mark agent as stopped and emit event.
    async fn mark_agent_stopped(
        agents: &Arc<RwLock<HashMap<Uuid, AgentHandle>>>,
        app_handle: &Arc<RwLock<Option<tauri::AppHandle>>>,
        agent_id: Uuid,
    ) {
        {
            let mut agents_lock = agents.write().await;
            if let Some(agent) = agents_lock.get_mut(&agent_id)
                && !matches!(
                    agent.status,
                    AgentStatus::Stopped | AgentStatus::Error(_) | AgentStatus::Completed
                )
            {
                agent.status = AgentStatus::Stopped;
            }
        }

        let handle_guard = app_handle.read().await;
        if let Some(ref handle) = *handle_guard {
            use tauri::Emitter;
            if let Err(e) = handle.emit("agent:stopped", AgentStoppedPayload { agent_id }) {
                tracing::warn!(agent_id = %agent_id, error = %e, "Failed to emit agent:stopped");
            }
        }
    }

    /// Stop an agent by ID.
    ///
    /// Handles both Terminal mode (PTY) and JSON mode (piped) agents.
    pub async fn stop_agent(&self, id: Uuid) -> Result<(), AgentError> {
        let mut agents = self.agents.write().await;
        let agent = agents.get_mut(&id).ok_or(AgentError::NotFound(id))?;

        agent.status = AgentStatus::Stopping;

        // Terminal mode: Send termination signal via PTY child handle
        if let Some(ref child_handle) = agent.process {
            #[cfg(unix)]
            {
                if let Some(pid) = child_handle.process_id() {
                    if let Ok(pid_t) = libc::pid_t::try_from(pid) {
                        #[allow(unsafe_code)]
                        let result = unsafe { libc::kill(pid_t, libc::SIGTERM) };
                        if result == 0 {
                            tracing::debug!(agent_id = %id, pid = pid, "Sent SIGTERM to agent process (PTY)");
                        } else {
                            let err = std::io::Error::last_os_error();
                            tracing::warn!(agent_id = %id, pid = pid, error = %err, "SIGTERM failed (PTY)");
                        }
                    }
                }
            }

            #[cfg(windows)]
            {
                let mut child = child_handle.lock().await;
                if let Err(e) = child.kill() {
                    tracing::warn!(agent_id = %id, error = %e, "Failed to kill agent process (PTY)");
                }
            }
        }

        // JSON mode: Stop via piped handle
        if let Some(ref piped_handle) = agent.piped_handle {
            // Close stdin to signal EOF
            piped_handle.close_stdin().await;

            // Send SIGTERM via process ID
            #[cfg(unix)]
            {
                if let Some(pid) = piped_handle.process_id() {
                    if let Ok(pid_t) = libc::pid_t::try_from(pid) {
                        #[allow(unsafe_code)]
                        let result = unsafe { libc::kill(pid_t, libc::SIGTERM) };
                        if result == 0 {
                            tracing::debug!(agent_id = %id, pid = pid, "Sent SIGTERM to agent process (piped)");
                        } else {
                            let err = std::io::Error::last_os_error();
                            tracing::warn!(agent_id = %id, pid = pid, error = %err, "SIGTERM failed (piped)");
                        }
                    }
                }
            }

            #[cfg(windows)]
            {
                if let Err(e) = piped_handle.kill().await {
                    tracing::warn!(agent_id = %id, error = %e, "Failed to kill agent process (piped)");
                }
            }
        }

        // Drop PTY master to signal EOF to the child
        agent.pty_master = None;

        agent.status = AgentStatus::Stopped;
        tracing::info!(agent_id = %id, "Agent stopped");

        Ok(())
    }

    /// Stop all running agents.
    ///
    /// Returns a vector of results for each agent that was attempted to be stopped.
    /// Each result contains either the agent ID on success or the error on failure.
    /// Agents with status `Stopped` or `Stopping` are skipped.
    /// Continues stopping remaining agents even if some fail.
    pub async fn stop_all_agents(&self) -> Vec<Result<Uuid, AgentError>> {
        // Collect IDs of agents that are not already stopped
        let agent_ids: Vec<Uuid> = {
            let agents = self.agents.read().await;
            agents
                .values()
                .filter(|a| !matches!(a.status, AgentStatus::Stopped | AgentStatus::Stopping))
                .map(|a| a.id)
                .collect()
        };

        let mut results = Vec::with_capacity(agent_ids.len());

        for id in agent_ids {
            match self.stop_agent(id).await {
                Ok(()) => {
                    tracing::debug!(agent_id = %id, "Agent stopped during bulk stop");
                    results.push(Ok(id));
                }
                Err(e) => {
                    tracing::warn!(agent_id = %id, error = %e, "Failed to stop agent during bulk stop");
                    results.push(Err(e));
                }
            }
        }

        tracing::info!(
            total = results.len(),
            succeeded = results.iter().filter(|r| r.is_ok()).count(),
            "Bulk agent stop completed"
        );

        results
    }

    /// Gracefully shutdown all agents with timeout and force kill.
    ///
    /// This method is designed for app exit cleanup:
    /// 1. Send SIGTERM to all running agents
    /// 2. Wait up to `timeout` for processes to exit gracefully
    /// 3. Force kill (SIGKILL) any remaining processes
    /// 4. Clear all agent resources
    ///
    /// Returns the number of agents that were cleaned up.
    pub async fn graceful_shutdown(&self, timeout: Duration) -> usize {
        tracing::info!("Starting graceful shutdown of all agents");

        // Phase 1: Send SIGTERM to all running agents (both PTY and piped modes)
        let agent_pids: Vec<(Uuid, Option<u32>, bool)> = {
            let mut agents = self.agents.write().await;
            let mut results = Vec::new();

            for agent in agents.values_mut().filter(|a| !matches!(a.status, AgentStatus::Stopped)) {
                agent.status = AgentStatus::Stopping;

                let mut pid: Option<u32> = None;
                let has_piped = agent.piped_handle.is_some();

                // Terminal mode: SIGTERM via PTY child handle
                if let Some(ref child_handle) = agent.process {
                    pid = child_handle.process_id();
                    #[cfg(unix)]
                    if let Some(p) = pid
                        && let Ok(pid_t) = libc::pid_t::try_from(p)
                    {
                        #[allow(unsafe_code)]
                        let result = unsafe { libc::kill(pid_t, libc::SIGTERM) };
                        if result == 0 {
                            tracing::debug!(agent_id = %agent.id, pid = p, "Sent SIGTERM (PTY)");
                        } else {
                            let err = std::io::Error::last_os_error();
                            tracing::warn!(agent_id = %agent.id, pid = p, error = %err, "SIGTERM failed (PTY)");
                        }
                    }
                }

                // JSON mode: close stdin + SIGTERM via piped handle
                if let Some(ref piped_handle) = agent.piped_handle {
                    piped_handle.close_stdin().await;
                    pid = piped_handle.process_id();
                    #[cfg(unix)]
                    if let Some(p) = pid
                        && let Ok(pid_t) = libc::pid_t::try_from(p)
                    {
                        #[allow(unsafe_code)]
                        let result = unsafe { libc::kill(pid_t, libc::SIGTERM) };
                        if result == 0 {
                            tracing::debug!(agent_id = %agent.id, pid = p, "Sent SIGTERM (piped)");
                        } else {
                            let err = std::io::Error::last_os_error();
                            tracing::warn!(agent_id = %agent.id, pid = p, error = %err, "SIGTERM failed (piped)");
                        }
                    }
                }

                // Drop PTY master to signal EOF
                agent.pty_master = None;

                results.push((agent.id, pid, has_piped));
            }

            results
        };

        if agent_pids.is_empty() {
            tracing::info!("No agents to shutdown");
            return 0;
        }

        let count = agent_pids.len();
        tracing::info!(count, "Sent SIGTERM to agents, waiting for graceful exit");

        // Phase 2: Wait for processes to exit (poll every 100ms)
        let start = Instant::now();
        let poll_interval = Duration::from_millis(100);
        let mut logged_exited: std::collections::HashSet<Uuid> = std::collections::HashSet::new();

        while start.elapsed() < timeout {
            let mut all_exited = true;

            {
                let agents = self.agents.read().await;
                for (id, _pid, has_piped) in &agent_pids {
                    if let Some(agent) = agents.get(id) {
                        // Check PTY mode process
                        if let Some(ref child_handle) = agent.process {
                            let mut child = child_handle.lock().await;
                            match child.try_wait() {
                                Ok(Some(_status)) => {
                                    if logged_exited.insert(*id) {
                                        tracing::debug!(agent_id = %id, "Process exited gracefully (PTY)");
                                    }
                                }
                                Ok(None) => { all_exited = false; }
                                Err(e) => {
                                    tracing::warn!(agent_id = %id, error = %e, "Error checking process status (PTY)");
                                }
                            }
                        }
                        // Check piped mode process
                        else if *has_piped {
                            if let Some(ref piped_handle) = agent.piped_handle {
                                match piped_handle.try_wait().await {
                                    Ok(Some(_status)) => {
                                        if logged_exited.insert(*id) {
                                            tracing::debug!(agent_id = %id, "Process exited gracefully (piped)");
                                        }
                                    }
                                    Ok(None) => { all_exited = false; }
                                    Err(e) => {
                                        tracing::warn!(agent_id = %id, error = %e, "Error checking process status (piped)");
                                    }
                                }
                            }
                        }
                    }
                }
            }

            if all_exited {
                tracing::info!("All agents exited gracefully");
                break;
            }

            tokio::time::sleep(poll_interval).await;
        }

        // Phase 3: Force kill any remaining processes
        #[cfg(unix)]
        {
            let agents = self.agents.read().await;
            for (id, pid, _has_piped) in &agent_pids {
                if let Some(p) = pid
                    && let Ok(pid_t) = libc::pid_t::try_from(*p)
                {
                    // Check PTY mode
                    let still_running = if let Some(agent) = agents.get(id) {
                        if let Some(ref child_handle) = agent.process {
                            let mut child = child_handle.lock().await;
                            matches!(child.try_wait(), Ok(None))
                        } else if let Some(ref piped_handle) = agent.piped_handle {
                            matches!(piped_handle.try_wait().await, Ok(None))
                        } else {
                            false
                        }
                    } else {
                        false
                    };

                    if still_running {
                        #[allow(unsafe_code)]
                        unsafe {
                            libc::kill(pid_t, libc::SIGKILL);
                        }
                        tracing::warn!(agent_id = %id, pid = p, "Force killed agent with SIGKILL");
                    }
                }
            }
        }

        #[cfg(windows)]
        {
            let agents = self.agents.read().await;
            for (id, _pid, _has_piped) in &agent_pids {
                if let Some(agent) = agents.get(id) {
                    // PTY mode
                    if let Some(ref child_handle) = agent.process {
                        let mut child = child_handle.lock().await;
                        if let Ok(None) = child.try_wait() {
                            if let Err(e) = child.kill() {
                                tracing::warn!(agent_id = %id, error = %e, "Failed to force kill agent (PTY)");
                            } else {
                                tracing::warn!(agent_id = %id, "Force killed agent (PTY)");
                            }
                        }
                    }
                    // Piped mode
                    if let Some(ref piped_handle) = agent.piped_handle {
                        if let Ok(None) = piped_handle.try_wait().await {
                            if let Err(e) = piped_handle.kill().await {
                                tracing::warn!(agent_id = %id, error = %e, "Failed to force kill agent (piped)");
                            } else {
                                tracing::warn!(agent_id = %id, "Force killed agent (piped)");
                            }
                        }
                    }
                }
            }
        }

        // Phase 4: Mark all as stopped and clear
        {
            let mut agents = self.agents.write().await;
            for agent in agents.values_mut() {
                agent.status = AgentStatus::Stopped;
                agent.process = None;
                agent.piped_handle = None;
            }
            agents.clear();
        }

        tracing::info!(count, "Graceful shutdown complete");
        count
    }

    /// Restart an agent by stopping it and respawning with the same configuration.
    ///
    /// Returns the new agent ID (which will be different from the original).
    ///
    /// The restart is performed atomically: the new agent is spawned before the old
    /// one is removed. If spawning fails, the old agent remains in a stopped state.
    ///
    /// # Errors
    ///
    /// Returns `AgentError::NotFound` if the agent doesn't exist.
    /// Returns `AgentError::SpawnFailed` if the new agent fails to spawn.
    pub async fn restart_agent(&self, id: Uuid) -> Result<Uuid, AgentError> {
        // Get the agent's name and config before stopping
        let (name, config) = {
            let agents = self.agents.read().await;
            let agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;
            (agent.name.clone(), agent.config.clone())
        };

        // Stop the existing agent first
        self.stop_agent(id).await?;

        // Spawn a new agent BEFORE removing the old one (atomic restart)
        // If spawn fails, old agent remains in stopped state for recovery
        let new_id = self.spawn_agent(name.clone(), config).await?;

        // Only remove the old agent after successful spawn
        {
            let mut agents = self.agents.write().await;
            agents.remove(&id);
        }

        // Emit agent:restarted event
        {
            let handle_guard = self.app_handle.read().await;
            if let Some(ref handle) = *handle_guard {
                use tauri::Emitter;
                if let Err(e) = handle.emit(
                    "agent:restarted",
                    AgentRestartedPayload {
                        old_agent_id: id,
                        new_agent_id: new_id,
                        name: name.clone(),
                    },
                ) {
                    tracing::warn!(old_agent_id = %id, new_agent_id = %new_id, error = %e, "Failed to emit agent:restarted event");
                }
            }
        }

        tracing::info!(
            old_agent_id = %id,
            new_agent_id = %new_id,
            name = %name,
            "Agent restarted"
        );

        Ok(new_id)
    }

    /// Send input to an agent.
    ///
    /// For JSON mode, input is formatted as stream-json.
    /// For Terminal mode, input is sent raw to the PTY.
    pub async fn send_input(&self, id: Uuid, input: &str) -> Result<(), AgentError> {
        let agents = self.agents.read().await;
        let agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;

        // Check for piped handle first (JSON mode)
        if let Some(ref piped_handle) = agent.piped_handle {
            // Format input as stream-json (Anthropic API format)
            let json_input = serde_json::json!({
                "type": "user",
                "message": {
                    "role": "user",
                    "content": [{
                        "type": "text",
                        "text": input
                    }]
                }
            });
            let input_line = format!("{}\n", json_input);

            piped_handle
                .write(input_line.as_bytes())
                .await
                .map_err(AgentError::IoError)?;

            tracing::debug!(agent_id = %id, input = %input, "Sent JSON input to agent (piped)");
            return Ok(());
        }

        // Fall back to PTY handle (Terminal mode)
        if let Some(ref pty_handle) = agent.pty_master {
            // For terminal mode, send raw input (add newline)
            let raw_input = format!("{}\n", input);

            pty_handle
                .write(raw_input.as_bytes())
                .await
                .map_err(AgentError::IoError)?;

            tracing::debug!(agent_id = %id, input = %input, "Sent raw input to agent (PTY)");
            return Ok(());
        }

        Err(AgentError::PtyError(
            "No I/O handle available for agent".to_string(),
        ))
    }

    /// Resize an agent's terminal.
    pub async fn resize(&self, id: Uuid, cols: u16, rows: u16) -> Result<(), AgentError> {
        let agents = self.agents.read().await;
        let agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;

        if let Some(ref pty_handle) = agent.pty_master {
            pty_handle
                .resize(PtySize {
                    rows,
                    cols,
                    pixel_width: 0,
                    pixel_height: 0,
                })
                .await
                .map_err(AgentError::PtyError)?;

            tracing::debug!(agent_id = %id, cols, rows, "Resized agent terminal");
            Ok(())
        } else {
            Err(AgentError::PtyError(
                "No PTY available for agent".to_string(),
            ))
        }
    }

    /// Get the status of an agent.
    pub async fn get_status(&self, id: Uuid) -> Result<AgentStatus, AgentError> {
        let agents = self.agents.read().await;
        let agent = agents.get(&id).ok_or(AgentError::NotFound(id))?;
        Ok(agent.status.clone())
    }

    /// List all agents.
    pub async fn list_agents(&self) -> Vec<(Uuid, String, AgentStatus)> {
        let agents = self.agents.read().await;
        agents
            .values()
            .map(|a| (a.id, a.name.clone(), a.status.clone()))
            .collect()
    }

    /// Get a reference to the agents map for external access.
    pub fn agents(&self) -> Arc<RwLock<HashMap<Uuid, AgentHandle>>> {
        Arc::clone(&self.agents)
    }
}

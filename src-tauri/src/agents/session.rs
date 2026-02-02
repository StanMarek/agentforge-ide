//! Session persistence for agents.
//!
//! Handles saving and restoring agent sessions.

use chrono::Utc;
use uuid::Uuid;

use crate::state::SessionData;

impl SessionData {
    /// Create a new session data instance.
    pub fn new(id: Uuid, name: String) -> Self {
        let now = Utc::now();
        Self {
            id,
            name,
            created_at: now,
            last_active: now,
            working_dir: None,
            task: None,
            tags: Vec::new(),
        }
    }

    /// Update the last active timestamp.
    pub fn touch(&mut self) {
        self.last_active = Utc::now();
    }

    /// Set the working directory.
    pub fn set_working_dir(&mut self, dir: String) {
        self.working_dir = Some(dir);
    }

    /// Set the task description.
    pub fn set_task(&mut self, task: String) {
        self.task = Some(task);
    }

    /// Add a tag.
    pub fn add_tag(&mut self, tag: String) {
        if !self.tags.contains(&tag) {
            self.tags.push(tag);
        }
    }
}
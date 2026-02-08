# Security Policy

## Supported Versions

| Version | Supported |
|---------|-----------|
| 0.1.x   | Current |

## Reporting a Vulnerability

If you discover a security vulnerability, please report it responsibly:

1. **Do not** open a public issue
2. Email **security@agentforge.dev** (placeholder — update with real contact)
3. Include:
   - Description of the vulnerability
   - Steps to reproduce
   - Potential impact
4. Allow up to 72 hours for an initial response

## Scope

AgentForge spawns external processes (`claude` CLI) and manages PTY sessions. Security concerns related to:

- Process isolation and sandboxing
- Input injection via agent stdin
- IPC message validation between frontend and backend
- File system access through Tauri commands

are particularly relevant and appreciated.

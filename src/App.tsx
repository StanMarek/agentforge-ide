import { useState, useEffect } from "react";
import { invoke } from "@tauri-apps/api/core";

function App() {
  const [greetMsg, setGreetMsg] = useState("");
  const [name, setName] = useState("");

  async function greet() {
    setGreetMsg(await invoke("greet", { name }));
  }

  useEffect(() => {
    // Test Tauri API on mount
    invoke("greet", { name: "AgentForge" }).then((msg) =>
      setGreetMsg(msg as string)
    );
  }, []);

  return (
    <main className="min-h-screen bg-zinc-900 text-zinc-100 flex flex-col items-center justify-center p-8">
      <h1 className="text-4xl font-bold mb-8">AgentForge</h1>
      <p className="text-zinc-400 mb-8">
        High-performance IDE for orchestrating AI coding agents
      </p>

      <div className="flex gap-4 mb-8">
        <input
          type="text"
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="Enter a name..."
          className="px-4 py-2 bg-zinc-800 border border-zinc-700 rounded-lg focus:outline-none focus:border-blue-500"
        />
        <button
          onClick={greet}
          className="px-6 py-2 bg-blue-600 hover:bg-blue-700 rounded-lg font-medium transition-colors"
        >
          Greet
        </button>
      </div>

      {greetMsg && (
        <p className="text-lg text-green-400 bg-zinc-800 px-6 py-3 rounded-lg">
          {greetMsg}
        </p>
      )}
    </main>
  );
}

export default App;

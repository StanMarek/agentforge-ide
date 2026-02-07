import { TitleBar } from "./TitleBar";
import { LeftSidebar } from "./LeftSidebar";
import { MainChat } from "./MainChat";
import { RightSidebar } from "./RightSidebar";

export function V3Shell() {
  return (
    <div className="h-screen w-screen bg-[var(--bg-primary)] text-[var(--text-primary)] flex flex-col">
      <TitleBar />
      <div className="flex flex-1 overflow-hidden">
        <LeftSidebar />
        <MainChat />
        <RightSidebar />
      </div>
    </div>
  );
}

export default V3Shell;

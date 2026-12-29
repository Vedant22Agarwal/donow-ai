import { useState } from "react";

import DubbingSection from "./components/DubbingSection";
import VoiceCloningSection from "./components/VoiceCloningSection";
import DubbingJobsSection from "./components/DubbingJobsSection";

function ContentStudio() {
  const [jobsRefreshKey, setJobsRefreshKey] = useState(0);

  const handleJobCreated = () => {
    setJobsRefreshKey((previous) => previous + 1);
  };

  return (
    <div className="mx-auto w-full max-w-5xl space-y-8">
      {/* Page Header */}
      <div>
        <div className="mb-3 flex items-center gap-2 text-sm font-medium text-violet-500">
          <span>✦</span>
          Sarvam AI Content Studio
        </div>

        <h1 className="text-2xl font-bold sm:text-3xl">
          AI Video & Audio Studio
        </h1>

        <p className="mt-2 max-w-2xl text-sm leading-relaxed text-[var(--text-secondary)] sm:text-base">
          Dub your content into multiple Indian languages and generate natural
          speech using cloned voices.
        </p>
      </div>

      {/* Dubbing Creation */}
      <DubbingSection onJobCreated={handleJobCreated} />

      {/* Dubbing Jobs Dashboard */}
      <DubbingJobsSection refreshKey={jobsRefreshKey} />
      
      {/* Voice Cloning */}
      <VoiceCloningSection />

    </div>
  );
}

export default ContentStudio;

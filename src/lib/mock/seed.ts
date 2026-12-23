/**
 * Sample data used when MOCK_MODE=true.
 * Uses local SVG thumbnails in public/mock/ so there are no broken external links.
 */

export type ExamType = "JEE" | "NEET" | "GATE";
export type NoteLanguage = "Hinglish" | "English" | "Hindi";
export type ThemeMood = "warm_night" | "midnight_rain" | "soft_morning";

export interface MockChannel {
  id: string;
  youtubeChannelId: string;
  handle: string;
  title: string;
  subject: string;
  exam: ExamType;
  avatarUrl: string;
}

export interface MockVideo {
  id: string;
  youtubeVideoId: string;
  channelId: string;
  channelTitle: string;
  title: string;
  thumbnailUrl: string;
  publishedAt: string;
  durationSeconds: number;
  watchedSeconds: number;
  watchLater: boolean;
  isShortHeuristic: boolean;
  playlistTitle: string;
}

export interface MockLecturePackPreview {
  videoId: string;
  exam: ExamType;
  language: NoteLanguage;
  overview: string;
  sections: Array<{
    title: string;
    startSeconds: number;
    keyPoint: string;
  }>;
  sampleQuiz: {
    id: string;
    label: "AI practice";
    type: "mcq";
    prompt: string;
    options: string[];
    correctAnswer: string;
    explanation: string;
    startSeconds: number;
    concept: string;
  };
}

export interface MockMistake {
  id: string;
  videoId: string;
  videoTitle: string;
  concept: string;
  startSeconds: number;
  stage: 0 | 1 | 2;
  nextReviewLabel: string;
}

export interface MockStudySession {
  id: string;
  goal: string;
  plannedMinutes: 25 | 50 | 90;
  focusedMinutes: number;
  tabExits: number;
  lecturesCount: number;
  mistakesCount: number;
  startedAt: string;
}

export const MOCK_CHANNELS: MockChannel[] = [
  {
    id: "ch-physics",
    youtubeChannelId: "UC_MOCK_PHYSICS_01",
    handle: "@physicsconceptslab",
    title: "Physics Concepts Lab",
    subject: "Physics",
    exam: "JEE",
    avatarUrl: "/mock/thumb-physics.svg",
  },
  {
    id: "ch-biology",
    youtubeChannelId: "UC_MOCK_BIOLOGY_02",
    handle: "@bioclarityindia",
    title: "Bio Clarity",
    subject: "Biology",
    exam: "NEET",
    avatarUrl: "/mock/thumb-biology.svg",
  },
  {
    id: "ch-gate-cs",
    youtubeChannelId: "UC_MOCK_GATECS_03",
    handle: "@gatecsfoundry",
    title: "GATE CS Foundry",
    subject: "Operating Systems",
    exam: "GATE",
    avatarUrl: "/mock/thumb-cs.svg",
  },
];

export const MOCK_VIDEOS: MockVideo[] = [
  {
    id: "vid-electrostatics",
    youtubeVideoId: "MOCK_VID_001",
    channelId: "ch-physics",
    channelTitle: "Physics Concepts Lab",
    title: "Gauss's Law & Flux Through Symmetric Surfaces — Complete Lecture",
    thumbnailUrl: "/mock/thumb-physics.svg",
    publishedAt: "2026-12-18T10:00:00Z",
    durationSeconds: 3420,
    watchedSeconds: 1185,
    watchLater: true,
    isShortHeuristic: false,
    playlistTitle: "Electrostatics",
  },
  {
    id: "vid-rotational",
    youtubeVideoId: "MOCK_VID_002",
    channelId: "ch-physics",
    channelTitle: "Physics Concepts Lab",
    title: "Moment of Inertia: Parallel & Perpendicular Axis Theorems",
    thumbnailUrl: "/mock/thumb-physics-2.svg",
    publishedAt: "2026-12-14T14:30:00Z",
    durationSeconds: 2940,
    watchedSeconds: 0,
    watchLater: false,
    isShortHeuristic: false,
    playlistTitle: "Rotational Motion",
  },
  {
    id: "vid-photosynthesis",
    youtubeVideoId: "MOCK_VID_003",
    channelId: "ch-biology",
    channelTitle: "Bio Clarity",
    title: "Light Reaction & Calvin Cycle — Line-by-Line Revision",
    thumbnailUrl: "/mock/thumb-biology.svg",
    publishedAt: "2026-12-20T08:15:00Z",
    durationSeconds: 2580,
    watchedSeconds: 2580,
    watchLater: false,
    isShortHeuristic: false,
    playlistTitle: "Plant Physiology",
  },
  {
    id: "vid-os-scheduling",
    youtubeVideoId: "MOCK_VID_004",
    channelId: "ch-gate-cs",
    channelTitle: "GATE CS Foundry",
    title: "CPU Scheduling: SJF, SRTF, Round Robin Numericals",
    thumbnailUrl: "/mock/thumb-cs.svg",
    publishedAt: "2026-12-19T16:45:00Z",
    durationSeconds: 3120,
    watchedSeconds: 740,
    watchLater: true,
    isShortHeuristic: false,
    playlistTitle: "Operating Systems",
  },
  {
    id: "vid-quick-tip",
    youtubeVideoId: "MOCK_VID_005",
    channelId: "ch-physics",
    channelTitle: "Physics Concepts Lab",
    title: "Quick Sign Convention Reminder for Electric Flux",
    thumbnailUrl: "/mock/thumb-physics.svg",
    publishedAt: "2026-12-21T12:00:00Z",
    durationSeconds: 145,
    watchedSeconds: 0,
    watchLater: false,
    isShortHeuristic: true,
    playlistTitle: "Electrostatics",
  },
];

export const MOCK_LECTURE_PACK_PREVIEW: MockLecturePackPreview = {
  videoId: "vid-electrostatics",
  exam: "JEE",
  language: "Hinglish",
  overview:
    "Is lecture mein electric flux ka geometric meaning, Gauss's Law ka proof outline, aur symmetric Gaussian surfaces (sphere, cylinder, sheet) choose karne ka method cover kiya gaya hai.",
  sections: [
    {
      title: "Area Vector & Electric Flux",
      startSeconds: 185,
      keyPoint: "Closed surface ke liye area vector hamesha outward normal hota hai.",
    },
    {
      title: "Gauss's Law Statement",
      startSeconds: 1185,
      keyPoint: "Total flux sirf enclosed charge par depend karta hai, bahar ke charges par nahi.",
    },
    {
      title: "Infinite Charged Wire & Sheet",
      startSeconds: 2260,
      keyPoint: "Cylinder aur pillbox Gaussian surfaces symmetry se integral simple banate hain.",
    },
  ],
  sampleQuiz: {
    id: "q-gauss-1",
    label: "AI practice",
    type: "mcq",
    prompt:
      "If a charge q is placed just outside a closed sphere, what is the net electric flux through the sphere?",
    options: ["q / epsilon_0", "-q / epsilon_0", "Zero", "q / (2 epsilon_0)"],
    correctAnswer: "Zero",
    explanation:
      "Gauss's Law counts only charge enclosed inside the closed surface. An external charge contributes equal entering and leaving flux.",
    startSeconds: 1185,
    concept: "Enclosed vs external charge in Gauss's Law",
  },
};

export const MOCK_MISTAKES: MockMistake[] = [
  {
    id: "mis-1",
    videoId: "vid-electrostatics",
    videoTitle: "Gauss's Law & Flux Through Symmetric Surfaces",
    concept: "Net flux due to charge placed outside a closed surface",
    startSeconds: 1185,
    stage: 0,
    nextReviewLabel: "Due in 1 day",
  },
  {
    id: "mis-2",
    videoId: "vid-os-scheduling",
    videoTitle: "CPU Scheduling: SJF, SRTF, Round Robin Numericals",
    concept: "Turnaround time vs waiting time in preemptive SRTF",
    startSeconds: 740,
    stage: 1,
    nextReviewLabel: "Due in 3 days",
  },
];

export const MOCK_SESSIONS: MockStudySession[] = [
  {
    id: "ses-1",
    goal: "Finish Gauss's Law and solve 5 practice questions",
    plannedMinutes: 50,
    focusedMinutes: 46,
    tabExits: 1,
    lecturesCount: 1,
    mistakesCount: 1,
    startedAt: "2026-12-22T18:00:00Z",
  },
];

"use client";

import Image from "next/image";
import { appConfig } from "@/app/app-config";
import {
  type FormEvent,
  type ReactNode,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  EmeraldAddIcon,
  EmeraldBack15Icon,
  EmeraldBackIcon,
  EmeraldDownloadIcon,
  EmeraldFavouritesIcon,
  EmeraldForward15Icon,
  EmeraldHomeIcon,
  EmeraldLibraryIcon,
  EmeraldMenuIcon,
  EmeraldNavFavouritesIcon,
  EmeraldNowPlayingIcon,
  EmeraldPauseIcon,
  EmeraldPlayIcon,
  EmeraldQueueIcon,
  EmeraldRoomsIcon,
  EmeraldSearchIcon,
  EmeraldSleepTimerIcon,
  EmeraldSpeedIcon,
  EmeraldUploadIcon,
} from "@/components/emerald-icons";
import { Button } from "@/components/ui/button";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
  SheetTrigger,
} from "@/components/ui/sheet";
import { Slider } from "@/components/ui/slider";
import { Textarea } from "@/components/ui/textarea";
import { Toaster } from "@/components/ui/sonner";
import { toast } from "sonner";
import {
  DEFAULT_ROOM,
  canonicalRoomName,
  displayRoomName,
  roomComparisonKey,
} from "@/lib/story-metadata";
import {
  MAX_COVER_BYTES,
  type StorageBackend,
  maxAudioBytesFor,
} from "@/lib/media-storage";

type Story = {
  id: string;
  universe: number;
  title: string;
  duration: string;
  minutes: number;
  kind: string;
  narrator: string;
  description: string;
  cover: string;
  tags: string[];
  durationSeconds?: number;
  audioUrl?: string;
  room?: string;
  isFavourite?: boolean;
  progressSeconds?: number;
  createdAt?: string;
  uploaded?: boolean;
};

const demoStories: Story[] = [
  {
    id: "demo-1",
    universe: 17,
    title: "The City Beyond the Glass",
    duration: "14 min",
    minutes: 14,
    kind: "A night story",
    narrator: "Sample narrator",
    description:
      "A room above a sleeping city, one impossible moon, and a door that appears only after midnight.",
    cover: "/covers/moonlit-city.png",
    tags: ["Tender", "Longing", "Night"],
    room: "Rainy Evenings",
  },
  {
    id: "demo-2",
    universe: 41,
    title: "The Lighthouse at Low Tide",
    duration: "18 min",
    minutes: 18,
    kind: "A ghost story",
    narrator: "Sample narrator",
    description:
      "A keeper returns to a weathered lighthouse and finds a message hidden beneath the turning lamp.",
    cover: "/covers/lighthouse.png",
    tags: ["Dark", "Longing", "Tender"],
    room: "Quiet Mysteries",
  },
  {
    id: "demo-3",
    universe: 93,
    title: "The Observatory at Midnight",
    duration: "17 min",
    minutes: 17,
    kind: "A quiet adventure",
    narrator: "Sample narrator",
    description:
      "A forgotten letter, a brass telescope, and a sky full of secrets that refuses to stay silent.",
    cover: "/covers/observatory.png",
    tags: ["Strange", "Tender", "Adventure"],
    room: "Under Strange Stars",
  },
];

type View = "welcome" | "home" | "rooms" | "library" | "player" | "favourites";
type BrowseView = "home" | "rooms" | "library" | "favourites";

const OFFLINE_CACHE_NAME = "in-every-room-audio-v1";

function tagComparisonKey(tag: string) {
  return tag.trim().toLocaleLowerCase("en-US");
}

function compareLabels(left: string, right: string) {
  return left.localeCompare(right, "en", { sensitivity: "base" }) || left.localeCompare(right, "en");
}

function chooseMostUsedVariant(variants: Map<string, number>) {
  return [...variants.entries()]
    .sort(([leftLabel, leftCount], [rightLabel, rightCount]) =>
      rightCount - leftCount || compareLabels(leftLabel, rightLabel),
    )[0]?.[0] ?? "";
}

function canonicalRoomOptions(stories: Story[]) {
  const grouped = new Map<string, { count: number; variants: Map<string, number> }>();

  stories.forEach((story) => {
    const label = displayRoomName(story.room);
    const key = roomComparisonKey(label);
    const group = grouped.get(key) ?? { count: 0, variants: new Map<string, number>() };
    group.count += 1;
    group.variants.set(label, (group.variants.get(label) ?? 0) + 1);
    grouped.set(key, group);
  });

  return [...grouped.values()]
    .map((group) => ({ label: chooseMostUsedVariant(group.variants), count: group.count }))
    .sort((left, right) => right.count - left.count || compareLabels(left.label, right.label))
    .map((group) => group.label);
}

function mostUsedMoodTags(stories: Story[]) {
  const grouped = new Map<string, { count: number; variants: Map<string, number> }>();

  stories.forEach((story) => {
    const seenInStory = new Set<string>();
    story.tags.forEach((rawTag) => {
      const label = rawTag.trim();
      const key = tagComparisonKey(label);
      if (!key || seenInStory.has(key)) return;
      seenInStory.add(key);
      const group = grouped.get(key) ?? { count: 0, variants: new Map<string, number>() };
      group.count += 1;
      group.variants.set(label, (group.variants.get(label) ?? 0) + 1);
      grouped.set(key, group);
    });
  });

  return [...grouped.values()]
    .map((group) => ({ label: chooseMostUsedVariant(group.variants), count: group.count }))
    .sort((left, right) => right.count - left.count || compareLabels(left.label, right.label))
    .slice(0, 3)
    .map((group) => group.label);
}

function progressPercent(story: Story) {
  if (!story.durationSeconds || story.durationSeconds <= 0) return 0;
  return Math.min(100, Math.max(0, ((story.progressSeconds ?? 0) / story.durationSeconds) * 100));
}

function canResume(story: Story) {
  const percent = progressPercent(story);
  return percent >= 2 && percent < 97;
}

function remainingMinutes(story: Story) {
  const remainingSeconds = Math.max(
    0,
    (story.durationSeconds ?? story.minutes * 60) - (story.progressSeconds ?? 0),
  );
  return Math.max(1, Math.ceil(remainingSeconds / 60));
}

function formatClock(seconds: number) {
  if (!Number.isFinite(seconds) || seconds < 0) return "0:00";
  const rounded = Math.floor(seconds);
  const minutes = Math.floor(rounded / 60);
  return minutes + ":" + String(rounded % 60).padStart(2, "0");
}

function formatAddedDate(value?: string) {
  if (!value) return "Library sample";
  const normalized = value.includes("T") ? value : value.replace(" ", "T") + "Z";
  const date = new Date(normalized);
  if (Number.isNaN(date.getTime())) return "Added to the library";
  return "Added " + new Intl.DateTimeFormat("en", { month: "short", day: "numeric" }).format(date);
}

function universeLabel(story: Story) {
  return "Universe " + String(story.universe).padStart(3, "0");
}

function greetingForNow() {
  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  return `${greeting}, ${appConfig.ownerName}`;
}

export function StoryLibrary({ storageBackend }: { storageBackend: StorageBackend }) {
  const [view, setView] = useState<View>("welcome");
  const [returnView, setReturnView] = useState<BrowseView>("home");
  const [selected, setSelected] = useState<Story | null>(null);
  const [allStories, setAllStories] = useState<Story[]>([]);
  const [libraryReady, setLibraryReady] = useState(false);
  const [current, setCurrent] = useState<Story>(demoStories[0]);
  const [playing, setPlaying] = useState(false);
  const [hasPlaybackSession, setHasPlaybackSession] = useState(false);
  const [favourites, setFavourites] = useState<string[]>([]);
  const [filter, setFilter] = useState("All");
  const [activeRoom, setActiveRoom] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [progress, setProgress] = useState([0]);
  const [playbackRate, setPlaybackRate] = useState(1);
  const [sleepMinutes, setSleepMinutes] = useState(0);
  const [uploadOpen, setUploadOpen] = useState(false);
  const [greeting, setGreeting] = useState(greetingForNow);
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const lastProgressSave = useRef(0);

  useEffect(() => {
    let active = true;
    fetch("/api/stories")
      .then(async (response) => {
        if (!response.ok) throw new Error("Library request failed");
        return await response.json() as { stories?: Story[] };
      })
      .then((data: { stories?: Story[] }) => {
        if (!active) return;
        const stories = data.stories?.length ? data.stories : demoStories;
        setAllStories(stories);
        setFavourites(stories.filter((story) => story.isFavourite).map((story) => story.id));
        if (data.stories?.length) {
          setCurrent(stories[0]);
          setProgress([progressPercent(stories[0])]);
        }
      })
      .catch(() => {
        if (active) setAllStories(demoStories);
      })
      .finally(() => {
        if (active) setLibraryReady(true);
      });

    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("/sw.js").catch(() => undefined);
    }
    return () => { active = false; };
  }, []);

  useEffect(() => {
    function refreshGreeting() {
      if (document.visibilityState === "visible") setGreeting(greetingForNow());
    }

    document.addEventListener("visibilitychange", refreshGreeting);
    window.addEventListener("focus", refreshGreeting);
    return () => {
      document.removeEventListener("visibilitychange", refreshGreeting);
      window.removeEventListener("focus", refreshGreeting);
    };
  }, []);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !current.audioUrl) return;
    audio.playbackRate = playbackRate;
    if (playing) {
      audio.play().catch(() => {
        setPlaying(false);
        toast.error("Tap play once more to begin this story.");
      });
    } else {
      audio.pause();
    }
  }, [current, playing, playbackRate]);

  useEffect(() => {
    if (!sleepMinutes || !playing) return;
    const timer = window.setTimeout(() => {
      setPlaying(false);
      setSleepMinutes(0);
      toast("Sleep timer ended. Goodnight.");
    }, sleepMinutes * 60 * 1000);
    return () => window.clearTimeout(timer);
  }, [playing, sleepMinutes]);

  useEffect(() => {
    if (!("mediaSession" in navigator) || !current.audioUrl) return;
    navigator.mediaSession.metadata = new MediaMetadata({
      title: current.title,
      artist: current.narrator,
      album: appConfig.name,
      artwork: [{ src: current.cover }],
    });
    navigator.mediaSession.setActionHandler("play", () => {
      setHasPlaybackSession(true);
      setPlaying(true);
    });
    navigator.mediaSession.setActionHandler("pause", () => setPlaying(false));
    navigator.mediaSession.setActionHandler("seekbackward", () => skipBy(-15));
    navigator.mediaSession.setActionHandler("seekforward", () => skipBy(15));
    return () => {
      navigator.mediaSession.setActionHandler("play", null);
      navigator.mediaSession.setActionHandler("pause", null);
      navigator.mediaSession.setActionHandler("seekbackward", null);
      navigator.mediaSession.setActionHandler("seekforward", null);
    };
  }, [current]);

  const scopedStories = useMemo(() => {
    const base = view === "favourites"
      ? allStories.filter((story) => favourites.includes(story.id))
      : allStories;
    return activeRoom
      ? base.filter((story) => roomComparisonKey(story.room) === roomComparisonKey(activeRoom))
      : base;
  }, [activeRoom, allStories, favourites, view]);

  const moodFilters = useMemo(() => mostUsedMoodTags(scopedStories), [scopedStories]);
  const existingUploadedRooms = useMemo(
    () => canonicalRoomOptions(allStories.filter((story) => story.uploaded)),
    [allStories],
  );
  const effectiveFilter = filter === "All" || moodFilters.some(
    (tag) => tagComparisonKey(tag) === tagComparisonKey(filter),
  )
    ? filter
    : "All";

  const visibleStories = useMemo(() => {
    return effectiveFilter === "All"
      ? scopedStories
      : scopedStories.filter((story) =>
        story.tags.some((tag) => tagComparisonKey(tag) === tagComparisonKey(effectiveFilter)),
      );
  }, [effectiveFilter, scopedStories]);

  const searchResults = useMemo(() => {
    const needle = query.trim().toLocaleLowerCase();
    if (!needle) return [];
    return allStories.filter((story) =>
      [
        story.title,
        story.narrator,
        story.kind,
        story.room,
        universeLabel(story),
        ...story.tags,
      ]
        .filter(Boolean)
        .join(" ")
        .toLocaleLowerCase()
        .includes(needle),
    );
  }, [allStories, query]);

  const forYouStories = useMemo(() => {
    const ordered = [
      ...allStories.filter(canResume),
      ...allStories.filter((story) => favourites.includes(story.id)),
      ...allStories,
    ];
    return ordered.filter((story, index) =>
      ordered.findIndex((candidate) => candidate.id === story.id) === index,
    ).slice(0, 5);
  }, [allStories, favourites]);

  function toggleFavourite(id: string) {
    const nextValue = !favourites.includes(id);
    setFavourites((existing) =>
      existing.includes(id)
        ? existing.filter((storyId) => storyId !== id)
        : [...existing, id],
    );
    if (view === "favourites") setFilter("All");
    const story = allStories.find((candidate) => candidate.id === id);
    if (story?.uploaded) {
      fetch("/api/stories/" + id, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ isFavourite: nextValue }),
      }).catch(() => toast.error("That favourite could not be saved."));
    }
  }

  function beginStory(story: Story) {
    if (view !== "player" && view !== "welcome") setReturnView(view);
    setCurrent(story);
    setSelected(null);
    setView("player");
    setPlaying(Boolean(story.audioUrl));
    setHasPlaybackSession(Boolean(story.audioUrl));
    lastProgressSave.current = story.progressSeconds ?? 0;
    setProgress([progressPercent(story)]);
  }

  function openFullPlayer() {
    if (view !== "player" && view !== "welcome") setReturnView(view);
    setSelected(null);
    setView("player");
  }

  function skipBy(seconds: number) {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = Math.min(audio.duration, Math.max(0, audio.currentTime + seconds));
  }

  function seekTo(value: number[]) {
    setProgress(value);
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration)) return;
    audio.currentTime = audio.duration * (value[0] / 100);
  }

  function togglePlayback() {
    if (!current.audioUrl) {
      setPlaying(false);
      setHasPlaybackSession(false);
      toast("This preview has no audio yet. Upload a story to listen.");
      return;
    }
    setHasPlaybackSession(true);
    setPlaying((value) => !value);
  }

  function updateProgress() {
    const audio = audioRef.current;
    if (!audio || !Number.isFinite(audio.duration) || !audio.duration) return;
    setProgress([(audio.currentTime / audio.duration) * 100]);
    if (current.uploaded && Math.abs(audio.currentTime - lastProgressSave.current) >= 12) {
      lastProgressSave.current = audio.currentTime;
      setAllStories((existing) => existing.map((story) => story.id === current.id
        ? { ...story, progressSeconds: audio.currentTime, durationSeconds: audio.duration }
        : story));
      fetch("/api/stories/" + current.id, {
        method: "PATCH",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ progressSeconds: audio.currentTime }),
      }).catch(() => undefined);
    }
  }

  function cycleSpeed() {
    const rates = [1, 1.25, 1.5, 0.9];
    setPlaybackRate(rates[(rates.indexOf(playbackRate) + 1) % rates.length]);
  }

  function cycleSleepTimer() {
    const values = [0, 15, 30, 45];
    const next = values[(values.indexOf(sleepMinutes) + 1) % values.length];
    setSleepMinutes(next);
    toast(next ? "Sleep timer set for " + next + " minutes." : "Sleep timer turned off.");
  }

  async function saveOffline(story: Story) {
    if (!story.audioUrl) {
      toast("This sample artwork is already part of the app.");
      return;
    }
    try {
      const cache = await caches.open("in-every-room-audio-v1");
      await Promise.all([cache.add(story.audioUrl), cache.add(story.cover)]);
      toast.success("Saved for offline listening.");
    } catch {
      toast.error("The offline copy could not be saved yet.");
    }
  }

  async function deleteStory(story: Story) {
    if (!story.uploaded) throw new Error("Only uploaded stories can be deleted.");

    const response = await fetch("/api/stories/" + encodeURIComponent(story.id), {
      method: "DELETE",
    });
    const data = await response.json().catch(() => ({})) as { error?: string };
    if (!response.ok) {
      throw new Error(data.error || "The story could not be deleted. Please try again.");
    }

    let offlineCleanupFailed = false;
    if ("caches" in window) {
      try {
        const cache = await caches.open(OFFLINE_CACHE_NAME);
        const cachedResources = [story.audioUrl, story.cover].filter(
          (resource): resource is string => Boolean(resource),
        );
        await Promise.all(
          cachedResources.map((resource) => cache.delete(resource, { ignoreSearch: true })),
        );
      } catch {
        offlineCleanupFailed = true;
      }
    }

    const remainingUploads = allStories.filter(
      (candidate) => candidate.uploaded && candidate.id !== story.id,
    );
    const nextStories = remainingUploads.length ? remainingUploads : demoStories;

    if (current.id === story.id) {
      const audio = audioRef.current;
      if (audio) {
        audio.pause();
        audio.currentTime = 0;
      }
      setPlaying(false);
      setHasPlaybackSession(false);
      setSleepMinutes(0);
      setProgress([0]);
      lastProgressSave.current = 0;
      setCurrent(nextStories[0]);
      if ("mediaSession" in navigator) {
        navigator.mediaSession.metadata = null;
        navigator.mediaSession.playbackState = "none";
      }
    }

    setAllStories(nextStories);
    setFavourites((existing) => existing.filter((id) => id !== story.id));
    setFilter("All");
    setSelected(null);
    if (
      activeRoom &&
      !nextStories.some((candidate) =>
        roomComparisonKey(candidate.room) === roomComparisonKey(activeRoom),
      )
    ) {
      setActiveRoom(null);
    }

    if (offlineCleanupFailed) {
      toast.warning("Story deleted, but its offline copy could not be cleared. Clear this app’s site data to remove it.");
    } else {
      toast.success("Story deleted from this library.");
    }
  }

  function storyAdded(story: Story) {
    setAllStories((existing) => [story, ...existing.filter((candidate) => candidate.uploaded)]);
    setFilter("All");
    if (!current.audioUrl && !hasPlaybackSession) {
      setCurrent(story);
      setProgress([progressPercent(story)]);
    }
    setLibraryReady(true);
    setUploadOpen(false);
    toast.success("Your new universe is in the library.");
  }

  function navigate(next: BrowseView) {
    if (next === "home") setGreeting(greetingForNow());
    setSelected(null);
    setActiveRoom(null);
    setFilter("All");
    setView(next);
  }

  const title = activeRoom ?? (view === "favourites" ? "Favourites" : "Library");
  const subtitle = activeRoom
    ? visibleStories.length + " " + (visibleStories.length === 1 ? "story" : "stories") + ", gathered in one room."
    : view === "favourites"
      ? "The stories you return to, again and again."
      : "Every universe, waiting where you left it.";
  const showMiniPlayer = Boolean(
    hasPlaybackSession && current.audioUrl && view !== "player" && view !== "welcome",
  );
  const selectedRoom = selected
    ? canonicalRoomName(selected.room, allStories.map((story) => story.room))
    : DEFAULT_ROOM;
  const ambience = selected
    ? "library"
    : view === "home"
      ? "home"
      : view === "rooms"
        ? "rooms"
        : view === "player"
          ? "player"
          : "library";

  return (
    <main className="emerald-stage">
      <section className="emerald-shell" data-ambience={ambience} aria-label={`${appConfig.name} audio library`}>
        <div className="emerald-grain" aria-hidden="true" />
        {view === "welcome" ? (
          <WelcomeScreen onEnter={() => setView("home")} />
        ) : (
          <>
            {view !== "player" ? (
              <EmeraldHeader
                uploadOpen={uploadOpen}
                onUploadOpen={setUploadOpen}
                onAdded={storyAdded}
                onHome={() => navigate("home")}
                existingRooms={existingUploadedRooms}
                storageBackend={storageBackend}
              />
            ) : null}

            <div className={
              "emerald-screen " +
              (view === "player" ? "emerald-screen-player " : "") +
              (showMiniPlayer ? "with-emerald-mini" : "")
            }>
              {selected ? (
                <StoryDetail
                  story={selected}
                  favourite={favourites.includes(selected.id)}
                  onBack={() => setSelected(null)}
                  onFavourite={() => toggleFavourite(selected.id)}
                  onPlay={() => beginStory(selected)}
                  onOffline={() => saveOffline(selected)}
                  roomName={selectedRoom}
                  onRoom={() => {
                    setSelected(null);
                    setActiveRoom(selectedRoom);
                    setFilter("All");
                    setView("library");
                  }}
                  onDelete={() => deleteStory(selected)}
                />
              ) : view === "player" ? (
                <Player
                  story={current}
                  playing={playing}
                  progress={progress}
                  onProgress={setProgress}
                  onToggle={togglePlayback}
                  onSeek={seekTo}
                  onSkip={skipBy}
                  playbackRate={playbackRate}
                  sleepMinutes={sleepMinutes}
                  onSpeed={cycleSpeed}
                  onSleep={cycleSleepTimer}
                  onBack={() => setView(returnView)}
                  onQueue={() => navigate("library")}
                  favourite={favourites.includes(current.id)}
                  onFavourite={() => toggleFavourite(current.id)}
                />
              ) : view === "home" ? (
                <HomeView
                  greeting={greeting}
                  ready={libraryReady}
                  stories={allStories}
                  forYou={forYouStories}
                  favourites={favourites}
                  query={query}
                  searchResults={searchResults}
                  onQuery={setQuery}
                  onOpen={setSelected}
                  onPlay={beginStory}
                  onFavourite={toggleFavourite}
                  onSeeAll={() => navigate("library")}
                />
              ) : view === "rooms" ? (
                <Rooms
                  stories={allStories}
                  ready={libraryReady}
                  onChoose={(room) => {
                    setSelected(null);
                    setActiveRoom(room);
                    setFilter("All");
                    setView("library");
                  }}
                />
              ) : (
                <Library
                  title={title}
                  subtitle={subtitle}
                  stories={visibleStories}
                  ready={libraryReady}
                  activeRoom={activeRoom}
                  onLeaveRoom={() => {
                    setActiveRoom(null);
                    setView("rooms");
                  }}
                  filter={effectiveFilter}
                  filters={moodFilters}
                  onFilter={setFilter}
                  favourites={favourites}
                  onFavourite={toggleFavourite}
                  onOpen={setSelected}
                  onPlay={beginStory}
                />
              )}
            </div>

            {showMiniPlayer ? (
              <MiniPlayer
                story={current}
                playing={playing}
                progress={progress[0]}
                onOpen={openFullPlayer}
                onToggle={togglePlayback}
              />
            ) : null}

            <EmeraldNav
              view={view}
              onNavigate={navigate}
              onPlayer={openFullPlayer}
            />
          </>
        )}

        <audio
          key={current.id}
          ref={audioRef}
          src={current.audioUrl}
          preload="metadata"
          onLoadedMetadata={(event) => {
            const audio = event.currentTarget;
            if (current.progressSeconds && current.progressSeconds < audio.duration) {
              audio.currentTime = current.progressSeconds;
            }
          }}
          onTimeUpdate={updateProgress}
          onPlay={() => {
            setHasPlaybackSession(true);
            setPlaying(true);
            if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "playing";
          }}
          onPause={() => {
            setPlaying(false);
            if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "paused";
          }}
          onEnded={() => {
            const completedSeconds = current.durationSeconds ?? current.minutes * 60;
            setPlaying(false);
            if ("mediaSession" in navigator) navigator.mediaSession.playbackState = "none";
            setProgress([100]);
            setAllStories((existing) => existing.map((story) => story.id === current.id
              ? { ...story, progressSeconds: completedSeconds }
              : story));
            if (current.uploaded) {
              fetch("/api/stories/" + current.id, {
                method: "PATCH",
                headers: { "content-type": "application/json" },
                body: JSON.stringify({ progressSeconds: completedSeconds }),
              }).catch(() => undefined);
            }
          }}
        />
        <Toaster theme="dark" position="top-center" />
      </section>
    </main>
  );
}

function WelcomeScreen({ onEnter }: { onEnter: () => void }) {
  return (
    <section className="emerald-welcome">
      <div className="emerald-welcome-shade" aria-hidden="true" />
      <div className="emerald-welcome-copy">
        <p>{appConfig.welcomeTagline}</p>
        <div className="emerald-welcome-sigil" aria-hidden="true">
          <span className="emerald-crescent" />
          <i />
        </div>
        <h1>{appConfig.welcomeTitleLines[0]}<br />{appConfig.welcomeTitleLines[1]}</h1>
      </div>
      <div className="emerald-welcome-footer">
        <p>
          {appConfig.welcomeDescriptionLines[0]}<br />
          {appConfig.welcomeDescriptionLines[1]}<br />
          {appConfig.welcomeDescriptionLines[2]}
        </p>
        <button type="button" onClick={onEnter}>
          {appConfig.enterLabel} <span aria-hidden="true">✦</span>
        </button>
      </div>
    </section>
  );
}

function EmeraldHeader({
  uploadOpen,
  onUploadOpen,
  onAdded,
  onHome,
  existingRooms,
  storageBackend,
}: {
  uploadOpen: boolean;
  onUploadOpen: (open: boolean) => void;
  onAdded: (story: Story) => void;
  onHome: () => void;
  existingRooms: string[];
  storageBackend: StorageBackend;
}) {
  return (
    <header className="emerald-header">
      <form className="emerald-lock-form" action="/api/auth/logout" method="post">
        <button
          className="emerald-header-crescent"
          type="submit"
          aria-label="Lock the library"
          title="Lock the library"
        />
      </form>
      <button type="button" className="emerald-brand" onClick={onHome}>
        <strong>{appConfig.name}</strong>
        <span aria-hidden="true"><i />☾<i /></span>
      </button>
      <Sheet open={uploadOpen} onOpenChange={onUploadOpen}>
        <SheetTrigger asChild>
          <button type="button" className="emerald-icon-button emerald-add-story" aria-label="Add a story">
            <EmeraldAddIcon />
          </button>
        </SheetTrigger>
        <UploadStorySheet
          onAdded={onAdded}
          existingRooms={existingRooms}
          storageBackend={storageBackend}
        />
      </Sheet>
    </header>
  );
}

function HomeView({
  greeting,
  ready,
  stories,
  forYou,
  favourites,
  query,
  searchResults,
  onQuery,
  onOpen,
  onPlay,
  onFavourite,
  onSeeAll,
}: {
  greeting: string;
  ready: boolean;
  stories: Story[];
  forYou: Story[];
  favourites: string[];
  query: string;
  searchResults: Story[];
  onQuery: (value: string) => void;
  onOpen: (story: Story) => void;
  onPlay: (story: Story) => void;
  onFavourite: (id: string) => void;
  onSeeAll: () => void;
}) {
  return (
    <section className="emerald-view emerald-home-view">
      <header className="emerald-home-greeting">
        <h2>{greeting} <span aria-hidden="true">✦</span></h2>
        <p>{appConfig.homePrompt}</p>
      </header>

      <label className="emerald-search">
        <EmeraldSearchIcon aria-hidden="true" />
        <span className="sr-only">Search stories</span>
        <input
          type="search"
          value={query}
          onChange={(event) => onQuery(event.target.value)}
          placeholder="Search rooms, stories, universes…"
        />
      </label>

      {query.trim() ? (
        <section className="emerald-section">
          <SectionHeading
            title="Search results"
            aside={searchResults.length + " found"}
          />
          <StoryRows
            stories={searchResults}
            ready={ready}
            favourites={favourites}
            onOpen={onOpen}
            onPlay={onPlay}
            onFavourite={onFavourite}
            empty="No room answered that search."
          />
        </section>
      ) : (
        <>
          <section className="emerald-section">
            <SectionHeading title="For you" action="See all" onAction={onSeeAll} />
            {!ready ? (
              <CardSkeletons />
            ) : (
              <div className="emerald-for-you" aria-label="Suggested stories">
                {forYou.map((story) => (
                  <article className="emerald-story-card" key={story.id}>
                    <button type="button" className="emerald-card-main" onClick={() => onOpen(story)}>
                      <span className="emerald-card-cover">
                        <Image src={story.cover} alt="" fill sizes="160px" />
                      </span>
                      <strong>{story.title}</strong>
                      <small>{universeLabel(story)}</small>
                    </button>
                    <button
                      type="button"
                      className="emerald-card-heart"
                      onClick={() => onFavourite(story.id)}
                      aria-label={favourites.includes(story.id) ? "Remove from favourites" : "Add to favourites"}
                      aria-pressed={favourites.includes(story.id)}
                    >
                      <EmeraldFavouritesIcon className={favourites.includes(story.id) ? "is-filled" : ""} />
                    </button>
                  </article>
                ))}
              </div>
            )}
          </section>

          <section className="emerald-section emerald-recent">
            <SectionHeading title="Recently uploaded" action="See all" onAction={onSeeAll} />
            <StoryRows
              stories={stories.slice(0, 4)}
              ready={ready}
              favourites={favourites}
              onOpen={onOpen}
              onPlay={onPlay}
              onFavourite={onFavourite}
              empty="Your first story will wait here."
            />
          </section>
        </>
      )}
    </section>
  );
}

function SectionHeading({
  title,
  action,
  aside,
  onAction,
}: {
  title: string;
  action?: string;
  aside?: string;
  onAction?: () => void;
}) {
  return (
    <div className="emerald-section-heading">
      <h3>{title}</h3>
      {action && onAction ? (
        <button type="button" onClick={onAction}>{action}</button>
      ) : aside ? <span aria-live="polite">{aside}</span> : null}
    </div>
  );
}

function CardSkeletons() {
  return (
    <div className="emerald-for-you" role="status" aria-live="polite">
      <span className="sr-only">Loading suggested stories</span>
      {[0, 1, 2].map((item) => <span className="emerald-card-skeleton" aria-hidden="true" key={item} />)}
    </div>
  );
}

function Library({
  title,
  subtitle,
  stories,
  ready,
  activeRoom,
  onLeaveRoom,
  filter,
  filters,
  onFilter,
  favourites,
  onFavourite,
  onOpen,
  onPlay,
}: {
  title: string;
  subtitle: string;
  stories: Story[];
  ready: boolean;
  activeRoom: string | null;
  onLeaveRoom: () => void;
  filter: string;
  filters: string[];
  onFilter: (filter: string) => void;
  favourites: string[];
  onFavourite: (id: string) => void;
  onOpen: (story: Story) => void;
  onPlay: (story: Story) => void;
}) {
  return (
    <section className="emerald-view emerald-library-view">
      {activeRoom ? (
        <button type="button" className="emerald-room-return" onClick={onLeaveRoom}>
          <EmeraldBackIcon /> All rooms
        </button>
      ) : null}
      <header className="emerald-page-heading">
        <p>Stories to keep me near.</p>
        <h2>{title}</h2>
        <span>{subtitle}</span>
      </header>
      <div className="emerald-filters" aria-label="Filter stories">
        {["All", ...filters].map((item) => (
          <button
            type="button"
            key={item}
            className={filter === item ? "active" : ""}
            onClick={() => onFilter(item)}
            aria-pressed={filter === item}
          >
            {item}
          </button>
        ))}
      </div>
      <StoryRows
        stories={stories}
        ready={ready}
        favourites={favourites}
        onOpen={onOpen}
        onPlay={onPlay}
        onFavourite={onFavourite}
        empty="No stories in this corner yet."
      />
    </section>
  );
}

function StoryRows({
  stories,
  ready,
  favourites,
  onOpen,
  onPlay,
  onFavourite,
  empty,
}: {
  stories: Story[];
  ready: boolean;
  favourites: string[];
  onOpen: (story: Story) => void;
  onPlay: (story: Story) => void;
  onFavourite: (id: string) => void;
  empty: string;
}) {
  if (!ready) {
    return (
      <div className="emerald-row-skeletons" role="status" aria-live="polite">
        <span className="sr-only">Opening the library</span>
        {[0, 1, 2, 3].map((item) => <span aria-hidden="true" key={item} />)}
      </div>
    );
  }

  if (!stories.length) {
    return (
      <div className="emerald-empty">
        <span className="emerald-empty-moon" aria-hidden="true" />
        <p>{empty}</p>
      </div>
    );
  }

  return (
    <div className="emerald-story-list">
      {stories.map((story) => {
        const resume = canResume(story);
        const percent = progressPercent(story);
        return (
          <article className="emerald-story-row" key={story.id}>
            <button type="button" className="emerald-story-main" onClick={() => onOpen(story)}>
              <span className="emerald-story-cover">
                <Image src={story.cover} alt="" fill sizes="82px" />
              </span>
              <span className="emerald-story-copy">
                <small>{universeLabel(story)}</small>
                <strong>{story.title}</strong>
                <span>{story.duration} · {story.kind}</span>
                {resume ? (
                  <span className="emerald-resume">
                    <i><b style={{ width: percent + "%" }} /></i>
                    <em>{remainingMinutes(story)} min left</em>
                  </span>
                ) : null}
              </span>
            </button>
            <div className="emerald-story-actions">
              <button
                type="button"
                onClick={() => onFavourite(story.id)}
                aria-label={favourites.includes(story.id) ? "Remove from favourites" : "Add to favourites"}
                aria-pressed={favourites.includes(story.id)}
              >
                <EmeraldFavouritesIcon className={favourites.includes(story.id) ? "is-filled" : ""} />
              </button>
              <button
                type="button"
                onClick={() => onPlay(story)}
                aria-label={(resume ? "Resume " : "Play ") + story.title}
              >
                <EmeraldPlayIcon />
              </button>
            </div>
          </article>
        );
      })}
    </div>
  );
}

function StoryDetail({
  story,
  favourite,
  onBack,
  onFavourite,
  onPlay,
  onOffline,
  roomName,
  onRoom,
  onDelete,
}: {
  story: Story;
  favourite: boolean;
  onBack: () => void;
  onFavourite: () => void;
  onPlay: () => void;
  onOffline: () => void;
  roomName: string;
  onRoom: () => void;
  onDelete: () => Promise<void>;
}) {
  const [optionsOpen, setOptionsOpen] = useState(false);
  const [confirmingDelete, setConfirmingDelete] = useState(false);
  const [deleting, setDeleting] = useState(false);
  const [deleteError, setDeleteError] = useState("");
  const deleteIntentRef = useRef<HTMLButtonElement | null>(null);
  const keepStoryRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!optionsOpen) return;
    (confirmingDelete ? keepStoryRef : deleteIntentRef).current?.focus();
  }, [confirmingDelete, optionsOpen]);

  function changeOptionsOpen(open: boolean) {
    if (!open && deleting) return;
    setOptionsOpen(open);
    if (!open) {
      setConfirmingDelete(false);
      setDeleteError("");
    }
  }

  async function confirmDelete() {
    setDeleting(true);
    setDeleteError("");
    try {
      await onDelete();
    } catch (problem) {
      setDeleteError(
        problem instanceof Error ? problem.message : "The story could not be deleted. Please try again.",
      );
      setDeleting(false);
    }
  }

  return (
    <article className="emerald-view emerald-detail-view">
      <button type="button" className="emerald-floating-back" onClick={onBack} aria-label="Back">
        <EmeraldBackIcon />
      </button>
      <div className="emerald-detail-cover">
        <Image src={story.cover} alt={"Cover artwork for " + story.title} fill sizes="430px" priority />
        <span>{universeLabel(story)}</span>
      </div>
      <div className="emerald-detail-copy">
        <h2>{story.title}</h2>
        <p className="emerald-detail-meta">{story.duration} · {story.kind}</p>
        <p className="emerald-detail-description">{story.description}</p>
        <button type="button" className="emerald-detail-room" onClick={onRoom}>
          <small>Room:</small> <span>{roomName}</span>
        </button>
        <div className={"emerald-detail-actions " + (story.uploaded ? "has-options" : "")}>
          <button type="button" className="emerald-primary-action" onClick={onPlay}>
            <EmeraldPlayIcon /> {canResume(story) ? "Resume story" : "Play story"}
          </button>
          <button
            type="button"
            className="emerald-round-action"
            onClick={onFavourite}
            aria-label="Toggle favourite"
            aria-pressed={favourite}
          >
            <EmeraldFavouritesIcon className={favourite ? "is-filled" : ""} />
          </button>
          <button
            type="button"
            className="emerald-round-action"
            onClick={onOffline}
            aria-label="Save offline"
          >
            <EmeraldDownloadIcon />
          </button>
          {story.uploaded ? (
            <Sheet open={optionsOpen} onOpenChange={changeOptionsOpen}>
              <SheetTrigger asChild>
                <button type="button" className="emerald-round-action" aria-label="More story options">
                  <EmeraldMenuIcon />
                </button>
              </SheetTrigger>
              <SheetContent
                side="bottom"
                className="emerald-story-options-sheet"
                showCloseButton={!deleting}
              >
                <SheetHeader>
                  <SheetTitle>{confirmingDelete ? "Delete this story?" : "Story options"}</SheetTitle>
                  <SheetDescription>
                    {confirmingDelete
                      ? `“${story.title}” will be removed from this library.`
                      : "A quiet corner for the things you do not need every day."}
                  </SheetDescription>
                </SheetHeader>
                {confirmingDelete ? (
                  <div className="emerald-delete-confirmation" aria-busy={deleting}>
                    <p>
                      Its audio, cover, saved progress, and favourite will be removed. This cannot be undone.
                    </p>
                    {deleteError ? <p className="emerald-delete-error" role="alert">{deleteError}</p> : null}
                    <div>
                      <button
                        type="button"
                        className="emerald-delete-cancel"
                        ref={keepStoryRef}
                        onClick={() => {
                          setConfirmingDelete(false);
                          setDeleteError("");
                        }}
                        disabled={deleting}
                      >
                        Keep story
                      </button>
                      <button
                        type="button"
                        className="emerald-delete-confirm"
                        onClick={() => void confirmDelete()}
                        disabled={deleting}
                      >
                        {deleting ? "Closing the room…" : "Delete story"}
                      </button>
                    </div>
                  </div>
                ) : (
                  <div className="emerald-story-options">
                    <button
                      type="button"
                      className="emerald-delete-intent"
                      ref={deleteIntentRef}
                      onClick={() => {
                        setConfirmingDelete(true);
                        setDeleteError("");
                      }}
                    >
                      <span>Delete story</span>
                      <small>Remove its audio and artwork from this library</small>
                    </button>
                  </div>
                )}
              </SheetContent>
            </Sheet>
          ) : null}
        </div>
        <div className="emerald-story-facts">
          <span>Narrated by {story.narrator}</span>
          <i aria-hidden="true" />
          <span>{formatAddedDate(story.createdAt)}</span>
        </div>
      </div>
    </article>
  );
}

function Player({
  story,
  playing,
  progress,
  onProgress,
  onToggle,
  onSeek,
  onSkip,
  playbackRate,
  sleepMinutes,
  onSpeed,
  onSleep,
  onBack,
  onQueue,
  favourite,
  onFavourite,
}: {
  story: Story;
  playing: boolean;
  progress: number[];
  onProgress: (value: number[]) => void;
  onToggle: () => void;
  onSeek: (value: number[]) => void;
  onSkip: (seconds: number) => void;
  playbackRate: number;
  sleepMinutes: number;
  onSpeed: () => void;
  onSleep: () => void;
  onBack: () => void;
  onQueue: () => void;
  favourite: boolean;
  onFavourite: () => void;
}) {
  const totalSeconds = story.durationSeconds ?? story.minutes * 60;
  const elapsedSeconds = Math.max(0, totalSeconds * (progress[0] / 100));
  const remainingSeconds = Math.max(0, totalSeconds - elapsedSeconds);

  return (
    <section className="emerald-player-view">
      <header className="emerald-player-header">
        <button type="button" onClick={onBack} aria-label="Back"><EmeraldBackIcon /></button>
        <div><small>Playing from</small><strong>{universeLabel(story)}</strong></div>
        <button
          type="button"
          onClick={onFavourite}
          aria-label="Toggle favourite"
          aria-pressed={favourite}
        >
          <EmeraldFavouritesIcon className={favourite ? "is-filled" : ""} />
        </button>
      </header>

      <div className={"emerald-turntable " + (playing ? "is-playing" : "")} aria-label="Emerald vinyl record player">
        <Image
          className="emerald-vinyl"
          src="/emerald/vinyl-disc.png"
          alt=""
          fill
          sizes="430px"
          priority
        />
        <Image
          className="emerald-tonearm"
          src="/emerald/vinyl-tonearm.png"
          alt=""
          fill
          sizes="430px"
          priority
        />
      </div>

      <div className="emerald-player-copy">
        <h2>{story.title}</h2>
        <p>{story.kind} · {story.narrator}</p>
      </div>

      <div className="emerald-timeline">
        <Slider
          value={progress}
          max={100}
          step={1}
          onValueChange={(value) => { onProgress(value); onSeek(value); }}
          thumbAriaLabel="Story progress"
          thumbAriaValueText={formatClock(elapsedSeconds) + " elapsed, " + formatClock(remainingSeconds) + " remaining"}
        />
        <div><span>{formatClock(elapsedSeconds)}</span><span>-{formatClock(remainingSeconds)}</span></div>
      </div>

      <div className="emerald-transport">
        <button type="button" onClick={() => onSkip(-15)} aria-label="Back 15 seconds">
          <EmeraldBack15Icon />
        </button>
        <button type="button" className="emerald-main-play" onClick={onToggle} aria-label={playing ? "Pause" : "Play"}>
          {playing ? <EmeraldPauseIcon /> : <EmeraldPlayIcon />}
        </button>
        <button type="button" onClick={() => onSkip(15)} aria-label="Forward 15 seconds">
          <EmeraldForward15Icon />
        </button>
      </div>

      <div className="emerald-player-tools">
        <button type="button" onClick={onSpeed}>
          <EmeraldSpeedIcon /><strong>{playbackRate}×</strong><small>Speed</small>
        </button>
        <button type="button" onClick={onSleep}>
          <EmeraldSleepTimerIcon /><strong>{sleepMinutes ? sleepMinutes + " min" : "Off"}</strong><small>Sleep timer</small>
        </button>
        <button type="button" onClick={onQueue}>
          <EmeraldQueueIcon /><strong>Browse</strong><small>Library</small>
        </button>
      </div>
    </section>
  );
}

function Rooms({
  stories,
  ready,
  onChoose,
}: {
  stories: Story[];
  ready: boolean;
  onChoose: (room: string) => void;
}) {
  const rooms = useMemo(() => {
    return canonicalRoomOptions(stories).map((name) => ({
      name,
      stories: stories.filter((story) =>
        roomComparisonKey(story.room) === roomComparisonKey(name),
      ),
    }));
  }, [stories]);

  return (
    <section className="emerald-view emerald-rooms-view">
      <header className="emerald-page-heading">
        <p>Every doorway keeps a mood.</p>
        <h2>Rooms</h2>
        <span>Your stories, gathered by atmosphere.</span>
      </header>
      {!ready ? (
        <div className="emerald-room-skeletons">{[0, 1, 2].map((item) => <span key={item} />)}</div>
      ) : rooms.length ? (
        <div className="emerald-room-list">
          {rooms.map((room, index) => (
            <button
              type="button"
              className={index === 0 ? "emerald-room-card featured" : "emerald-room-card"}
              key={room.name}
              onClick={() => onChoose(room.name)}
            >
              <Image src={room.stories[0].cover} alt="" fill sizes={index === 0 ? "430px" : "210px"} />
              <span className="emerald-room-shade" />
              <span className="emerald-room-copy">
                <small>{room.stories.length} {room.stories.length === 1 ? "story" : "stories"}</small>
                <strong>{room.name}</strong>
                {index === 0 ? <em>{room.stories[0].tags.slice(0, 2).join(" · ") || "A room of its own"}</em> : null}
              </span>
            </button>
          ))}
        </div>
      ) : (
        <div className="emerald-empty"><p>No rooms have been named yet.</p></div>
      )}
    </section>
  );
}

function MiniPlayer({
  story,
  playing,
  progress,
  onOpen,
  onToggle,
}: {
  story: Story;
  playing: boolean;
  progress: number;
  onOpen: () => void;
  onToggle: () => void;
}) {
  const clampedProgress = Math.min(100, Math.max(0, progress));
  return (
    <aside className="emerald-mini-player" aria-label="Current story">
      <button type="button" className="emerald-mini-main" onClick={onOpen}>
        <span className={"emerald-mini-vinyl " + (playing ? "is-playing" : "")}>
          <Image src="/emerald/vinyl-disc.png" alt="" fill sizes="48px" />
        </span>
        <span>
          <small>{playing ? "Now playing" : clampedProgress >= 2 && clampedProgress < 97 ? "Ready to resume" : "Ready when you are"}</small>
          <strong>{story.title}</strong>
        </span>
      </button>
      <button type="button" className="emerald-mini-toggle" onClick={onToggle} aria-label={playing ? "Pause story" : "Play story"}>
        {playing ? <EmeraldPauseIcon /> : <EmeraldPlayIcon />}
      </button>
      <i className="emerald-mini-progress" aria-hidden="true"><b style={{ width: clampedProgress + "%" }} /></i>
    </aside>
  );
}

function EmeraldNav({
  view,
  onNavigate,
  onPlayer,
}: {
  view: View;
  onNavigate: (view: BrowseView) => void;
  onPlayer: () => void;
}) {
  return (
    <nav className="emerald-nav" aria-label="Primary navigation">
      <EmeraldNavButton label="Home" active={view === "home"} icon={<EmeraldHomeIcon />} onClick={() => onNavigate("home")} />
      <EmeraldNavButton label="Rooms" active={view === "rooms"} icon={<EmeraldRoomsIcon />} onClick={() => onNavigate("rooms")} />
      <EmeraldNavButton label="Now playing" active={view === "player"} icon={<EmeraldNowPlayingIcon />} onClick={onPlayer} center />
      <EmeraldNavButton label="Library" active={view === "library"} icon={<EmeraldLibraryIcon />} onClick={() => onNavigate("library")} />
      <EmeraldNavButton label="Favourites" active={view === "favourites"} icon={<EmeraldNavFavouritesIcon />} onClick={() => onNavigate("favourites")} />
    </nav>
  );
}

function EmeraldNavButton({
  label,
  active,
  icon,
  onClick,
  center = false,
}: {
  label: string;
  active: boolean;
  icon: ReactNode;
  onClick: () => void;
  center?: boolean;
}) {
  return (
    <button
      type="button"
      className={"emerald-nav-button " + (active ? "active " : "") + (center ? "center" : "")}
      onClick={onClick}
      aria-current={active ? "page" : undefined}
    >
      <span>{icon}</span>
      <small>{label}</small>
    </button>
  );
}

function UploadStorySheet({
  onAdded,
  existingRooms,
  storageBackend,
}: {
  onAdded: (story: Story) => void;
  existingRooms: string[];
  storageBackend: StorageBackend;
}) {
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState("");
  const [roomValue, setRoomValue] = useState("");

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError("");
    const formElement = event.currentTarget;
    const form = new FormData(formElement);
    const audio = form.get("audio");
    const cover = form.get("cover");
    form.set("room", canonicalRoomName(roomValue, existingRooms));

    const maxAudioBytes = maxAudioBytesFor(storageBackend);
    if (audio instanceof File && audio.size > maxAudioBytes) {
      const maxAudioMegabytes = Math.round(maxAudioBytes / (1024 * 1024));
      setError(`Choose an audio file no larger than ${maxAudioMegabytes} MB.`);
      return;
    }
    if (cover instanceof File && cover.size > MAX_COVER_BYTES) {
      setError("Choose a cover image no larger than 10 MB.");
      return;
    }

    setUploading(true);
    try {
      if (audio instanceof File) {
        form.set("durationSeconds", String(await readAudioDuration(audio)));
      }
      const response = await fetch("/api/stories", { method: "POST", body: form });
      const data = await response.json() as { story?: Story; error?: string };
      if (!response.ok || !data.story) throw new Error(data.error || "The upload did not finish.");
      formElement.reset();
      setRoomValue("");
      onAdded(data.story);
    } catch (problem) {
      setError(problem instanceof Error ? problem.message : "The upload did not finish.");
    } finally {
      setUploading(false);
    }
  }

  return (
    <SheetContent side="bottom" className="upload-sheet emerald-upload-sheet">
      <SheetHeader>
        <SheetTitle>Add a new universe</SheetTitle>
        <SheetDescription>Your audio and artwork stay inside this private library.</SheetDescription>
      </SheetHeader>
      <form className="upload-form" onSubmit={submit}>
        <FieldGroup>
          <div className="form-grid">
            <Field>
              <FieldLabel htmlFor="story-title">Title</FieldLabel>
              <Input id="story-title" name="title" placeholder="The Room Beyond Tuesday" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="story-universe">Universe number</FieldLabel>
              <Input id="story-universe" name="universe" type="number" min="1" placeholder="104" required />
            </Field>
          </div>
          <div className="form-grid">
            <Field>
              <FieldLabel htmlFor="story-narrator">Narrator</FieldLabel>
              <Input id="story-narrator" name="narrator" placeholder={appConfig.narratorPlaceholder} required />
            </Field>
            <Field>
              <FieldLabel htmlFor="story-kind">Story type</FieldLabel>
              <Input id="story-kind" name="kind" placeholder="A quiet mystery" />
            </Field>
          </div>
          <Field>
            <FieldLabel htmlFor="story-description">Description</FieldLabel>
            <Textarea id="story-description" name="description" placeholder="A few words about what waits inside…" />
          </Field>
          <div className="form-grid">
            <Field>
              <FieldLabel htmlFor="story-room">Room</FieldLabel>
              <Input
                id="story-room"
                name="room"
                value={roomValue}
                onChange={(event) => setRoomValue(event.target.value)}
                list="story-room-options"
                autoComplete="off"
                placeholder="Rainy Evenings"
              />
              <datalist id="story-room-options">
                {existingRooms.map((room) => <option value={room} key={room} />)}
              </datalist>
              <p className="emerald-room-helper">
                Choose an existing room or name a new one. Blank stories rest in {DEFAULT_ROOM}.
              </p>
              {existingRooms.length ? (
                <div className="emerald-room-suggestions" aria-label="Existing rooms">
                  {existingRooms.map((room) => (
                    <button
                      type="button"
                      key={room}
                      onClick={() => setRoomValue(room)}
                      aria-pressed={roomComparisonKey(roomValue) === roomComparisonKey(room)}
                      disabled={uploading}
                    >
                      {room}
                    </button>
                  ))}
                </div>
              ) : null}
            </Field>
            <Field>
              <FieldLabel htmlFor="story-tags">Mood tags</FieldLabel>
              <Input id="story-tags" name="tags" placeholder="Tender, strange, night" />
            </Field>
          </div>
          <div className="form-grid file-grid">
            <Field>
              <FieldLabel htmlFor="story-cover">Cover image</FieldLabel>
              <Input id="story-cover" name="cover" type="file" accept="image/png,image/jpeg,image/webp" required />
            </Field>
            <Field>
              <FieldLabel htmlFor="story-audio">Audio story</FieldLabel>
              <Input id="story-audio" name="audio" type="file" accept="audio/*,.mp3" required />
            </Field>
          </div>
        </FieldGroup>
        {error ? <p className="upload-error" role="alert">{error}</p> : null}
        <Button className="gold-button upload-submit" type="submit" disabled={uploading}>
          <EmeraldUploadIcon /> {uploading ? "Opening the door…" : "Add to my library"}
        </Button>
      </form>
    </SheetContent>
  );
}

function readAudioDuration(file: File) {
  return new Promise<number>((resolve) => {
    const audio = document.createElement("audio");
    const url = URL.createObjectURL(file);
    const finish = (seconds: number) => {
      URL.revokeObjectURL(url);
      resolve(Number.isFinite(seconds) ? Math.round(seconds) : 0);
    };
    audio.preload = "metadata";
    audio.onloadedmetadata = () => finish(audio.duration);
    audio.onerror = () => finish(0);
    audio.src = url;
  });
}

import { createRoot } from "solid-js";
import { describe, expect, test, vi } from "vitest";

/**
 * Server limit handed out by the instance; changed per test
 */
let videoResolution: [number, number] = [1920, 1080];

vi.mock("livekit-client", () => ({
  Room: class {},
  Track: { Source: {} },
  VideoPresets: { h720: { resolution: {}, encoding: {} } },
  ScreenSharePresets: {
    h720fps30: { resolution: { width: 1280, height: 720 }, encoding: {} },
    h1080fps30: { resolution: { width: 1920, height: 1080 }, encoding: {} },
    original: { resolution: {}, encoding: {} },
  },
}));
vi.mock("solid-livekit-components", () => ({
  RoomContext: {},
  useTracks: () => () => [],
}));
vi.mock("@revolt/client", () => ({ useSound: vi.fn() }));
vi.mock("@revolt/common", () => ({ useDevice: vi.fn() }));
vi.mock("@revolt/modal", () => ({ useModals: vi.fn() }));
vi.mock("@revolt/state", () => ({ useState: vi.fn() }));
vi.mock("@revolt/instance", () => ({
  useInstance: () => ({
    config: { features: {} },
    limits: () => ({ video_resolution: videoResolution }),
  }),
}));
vi.mock("@revolt/ui/components/features/voice/callCard/VoiceCallCard", () => ({
  VoiceCallCardContext: () => null,
}));
vi.mock("./components/InRoom", () => ({ InRoom: () => null }));
vi.mock("./components/RoomAudioManager", () => ({
  RoomAudioManager: () => null,
}));
vi.mock("./VoiceProcessor", () => ({ VoiceProcessor: class {} }));

const { Voice } = await import("./state");

/**
 * Names of the qualities offered for the given server limit
 */
const offered = (limit: [number, number]) => {
  videoResolution = limit;
  return createRoot(() =>
    Object.keys(
      new Voice(
        {} as never,
        { openModal: vi.fn() } as never,
        {} as never,
        {} as never,
      ).getEnabledScreenShareQualities(),
    ),
  );
};

describe("screen share qualities follow the server limit", () => {
  test("a 720p limit only offers 720p", () => {
    expect(offered([1280, 720])).toEqual(["low"]);
  });

  test("the default 1080p limit adds 1080p at 60 FPS", () => {
    expect(offered([1920, 1080])).toEqual(["low", "high", "text", "high60"]);
  });

  test("a 4K limit offers everything up to 4K and source at 60 FPS", () => {
    expect(offered([3840, 2160])).toEqual([
      "low",
      "high",
      "text",
      "high60",
      "qhd60",
      "uhd60",
      "source60",
    ]);
  });

  test("no limit offers everything", () => {
    expect(offered([0, 0])).toContain("uhd60");
    expect(offered([0, 0])).toContain("source60");
  });

  test("4K 60 FPS asks for 60 FPS and a high bitrate", () => {
    videoResolution = [3840, 2160];
    const quality = createRoot(
      () =>
        new Voice(
          {} as never,
          { openModal: vi.fn() } as never,
          {} as never,
          {} as never,
        ).getEnabledScreenShareQualities().uhd60!,
    );
    expect(quality.resolution).toMatchObject({
      width: 3840,
      height: 2160,
      frameRate: 60,
    });
    expect(quality.encoding.maxFramerate).toBe(60);
    expect(quality.encoding.maxBitrate).toBeGreaterThanOrEqual(20_000_000);
  });
});

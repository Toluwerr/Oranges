import { createElement, registerElementStyle } from "../../core/index.js";
import type { ElementHandle } from "../../core/index.js";
import { defaultTokens } from "../../theme/index.js";
import { createComponent } from "../contract.js";
import type { ComponentHandle } from "../contract.js";
import { createIconButton } from "../controls/icon-button.js";
import { createButton } from "../controls/button.js";
import { createSlider } from "../controls/slider.js";
import { createText } from "./text.js";

export interface MediaState {
  readonly paused: boolean;
  readonly ended: boolean;
  readonly currentTime: number;
  readonly duration: number | null;
  readonly volume: number;
  readonly muted: boolean;
  readonly playbackRate: number;
}
export interface MediaPlayerProps {
  label: string;
  src: string;
  volume: number;
  muted: boolean;
  loop: boolean;
  playbackRate: number;
  preload: "none" | "metadata" | "auto";
  nativeControls: boolean;
  onStateChange: ((state: MediaState) => void) | null;
  onError: ((message: string) => void) | null;
}
export interface VideoTrack {
  readonly src: string;
  readonly label: string;
  readonly language: string;
  readonly kind?: "captions" | "subtitles";
  readonly default?: boolean;
}
export interface VideoPlayerProps extends MediaPlayerProps {
  poster: string;
  tracks: readonly VideoTrack[];
}
export type AudioPlayerProps = MediaPlayerProps;
export interface MediaPlayerHandle<P extends MediaPlayerProps, E extends HTMLMediaElement> extends ComponentHandle<P, HTMLDivElement> {
  readonly media: E;
  getState(): MediaState;
  play(): Promise<void>;
  pause(): this;
  seek(seconds: number): this;
}
export type AudioPlayerHandle = MediaPlayerHandle<AudioPlayerProps, HTMLAudioElement>;
export type VideoPlayerHandle = MediaPlayerHandle<VideoPlayerProps, HTMLVideoElement>;

const { color, space, radius } = defaultTokens;
const rates = [0.5, 0.75, 1, 1.25, 1.5, 2] as const;
const style = `
[data-ui-media-player] { display: flex; flex-direction: column; gap: ${space.sm}; min-width: 0; min-height: 0; }
[data-ui-media-player] video { display: block; width: 100%; max-width: 100%; min-height: 0; object-fit: contain; border-radius: ${radius.md}; background: ${color.surfaceInset}; }
[data-ui-media-player] audio { width: 100%; max-width: 100%; }
[data-ui-media-player] audio[hidden], [data-ui-media-controls][hidden], [data-ui-media-status][hidden] { display: none; }
[data-ui-media-controls] { display: flex; flex-direction: column; gap: ${space.xs}; min-width: 0; }
[data-ui-media-row] { display: flex; align-items: center; flex-wrap: wrap; gap: ${space.xs}; min-width: 0; }
[data-ui-media-player]:fullscreen { background: ${color.background}; padding: ${space.md}; box-sizing: border-box; justify-content: center; }
[data-ui-media-player]:fullscreen video { flex: 1 1 auto; height: 0; }
`;

function defaults(options: Partial<MediaPlayerProps>, label: string): MediaPlayerProps {
  return {
    label: options.label ?? label, src: options.src ?? "", volume: options.volume ?? 1,
    muted: options.muted ?? false, loop: options.loop ?? false, playbackRate: options.playbackRate ?? 1,
    preload: options.preload ?? "metadata", nativeControls: options.nativeControls ?? false,
    onStateChange: options.onStateChange ?? null, onError: options.onError ?? null
  };
}

function validate(props: Readonly<MediaPlayerProps>): void {
  if (!props.label.trim() || typeof props.src !== "string" ||
    !Number.isFinite(props.volume) || props.volume < 0 || props.volume > 1 ||
    !rates.some(rate => rate === props.playbackRate) ||
    !["none", "metadata", "auto"].includes(props.preload)) {
    throw new RangeError("Invalid media player properties");
  }
}

function clock(seconds: number): string {
  if (!Number.isFinite(seconds) || seconds < 0) return "--:--";
  const whole = Math.floor(seconds);
  const hours = Math.floor(whole / 3600);
  const minutes = Math.floor(whole / 60) % 60;
  const suffix = String(whole % 60).padStart(2, "0");
  return hours ? hours + ":" + String(minutes).padStart(2, "0") + ":" + suffix : minutes + ":" + suffix;
}

function createPlayer<P extends MediaPlayerProps, E extends HTMLMediaElement>(
  media: ElementHandle<E>, initial: P,
  configure?: (props: Readonly<P>, previous: Readonly<P> | undefined) => void
): MediaPlayerHandle<P, E> {
  validate(initial);
  const element = media.element;
  const doc = element.ownerDocument;
  const video = element.localName === "video";
  const root = createElement("div", { attributes: { "data-ui-media-player": true, role: "group" } }, doc);
  const controls = createElement("div", { attributes: { "data-ui-media-controls": true } }, doc);
  const row = createElement("div", { attributes: { "data-ui-media-row": true } }, doc);
  const status = createText({ text: "", tone: "secondary", variant: "caption" }, doc);
  status.update({ attributes: { role: "status", "data-ui-media-status": true, hidden: true } });
  const time = createText({ text: "0:00 / --:--", variant: "caption", tone: "secondary" }, doc);
  const play = createIconButton({ label: "Play", icon: "play", onClick: () => {
    if (element.paused || element.ended) void playMedia().catch(reportError);
    else element.pause();
  } }, doc);
  const mute = createIconButton({ label: "Mute", icon: "volume-2", onClick: () => {
    component.setProps({ muted: !element.muted } as Partial<P>);
  } }, doc);
  const volume = createSlider({ label: "Volume", min: 0, max: 100, value: Math.round(initial.volume * 100), onInput: value => {
    component.setProps({ volume: value / 100, muted: value === 0 ? element.muted : false } as Partial<P>);
  } }, doc).setLayout({ width: 80 });
  const seek = createSlider({ label: "Playback position", min: 0, max: 1000, value: 0, disabled: true, onInput: value => {
    if (Number.isFinite(element.duration) && element.duration > 0) seekMedia(value * element.duration / 1000);
  } }, doc);
  const speed = createButton({ label: initial.playbackRate + "×", variant: "ghost", size: "small", onClick: () => {
    const index = rates.findIndex(rate => rate === element.playbackRate);
    component.setProps({ playbackRate: rates[(index + 1) % rates.length]! } as Partial<P>);
  } }, doc);
  speed.update({ attributes: { title: "Playback speed" } });
  row.append(play).append(mute).append(volume).append(time).append(speed);
  const fullscreen = video && typeof root.element.requestFullscreen === "function" && doc.fullscreenEnabled
    ? createIconButton({ label: "Fullscreen", icon: "maximize", onClick: () => {
      const scope = root.element.getRootNode() as Document | ShadowRoot;
      if (scope.fullscreenElement === root.element) void doc.exitFullscreen().catch(reportError);
      else void root.element.requestFullscreen().catch(reportError);
    } }, doc) : null;
  if (fullscreen) row.append(fullscreen);
  controls.append(seek).append(row);
  root.append(media).append(controls).append(status);
  let lastState = "";

  function getState(): MediaState {
    return {
      paused: element.paused, ended: element.ended, currentTime: element.currentTime,
      duration: Number.isFinite(element.duration) ? element.duration : null,
      volume: element.volume, muted: element.muted, playbackRate: element.playbackRate
    };
  }

  function setStatus(message: string): void {
    if (root.disposed) return;
    status.setProps({ text: message });
    status.update({ attributes: { hidden: !message } });
  }

  function reportError(error: unknown): void {
    if (root.disposed) return;
    const message = error instanceof Error ? error.message : String(error);
    setStatus(message);
    component.props.onError?.(message);
  }

  function sync(): void {
    if (root.disposed) return;
    const s = getState();
    const canSeek = s.duration !== null && s.duration > 0;
    play.setProps({ label: s.paused || s.ended ? "Play" : "Pause", icon: s.paused || s.ended ? "play" : "pause", disabled: !element.getAttribute("src") });
    mute.setProps({ label: s.muted ? "Unmute" : "Mute", icon: s.muted || s.volume === 0 ? "volume-x" : "volume-2" });
    volume.setProps({ value: Math.max(0, Math.min(100, Math.round(s.volume * 100))) });
    seek.setProps({ disabled: !canSeek, value: canSeek ? Math.max(0, Math.min(1000, Math.round(s.currentTime * 1000 / s.duration!))) : 0 });
    time.setProps({ text: clock(s.currentTime) + " / " + (element.duration === Infinity ? "Live" : s.duration === null ? "--:--" : clock(s.duration)) });
    seek.update({ attributes: { "aria-valuetext": clock(s.currentTime) + (s.duration === null ? "" : " of " + clock(s.duration)) } });
    speed.setProps({ label: s.playbackRate + "×" });
    speed.update({ attributes: { "aria-label": "Playback speed: " + s.playbackRate + " times" } });
    if (fullscreen) {
      const scope = root.element.getRootNode() as Document | ShadowRoot;
      const active = scope.fullscreenElement === root.element;
      fullscreen.setProps({ label: active ? "Exit fullscreen" : "Fullscreen", icon: active ? "minimize" : "maximize" });
    }
  }

  function notify(): void {
    if (root.disposed) return;
    sync();
    const state = getState();
    const key = JSON.stringify(state);
    if (key !== lastState) {
      lastState = key;
      component.props.onStateChange?.(state);
    }
  }

  async function playMedia(): Promise<void> {
    if (root.disposed) throw new Error("Media player disposed");
    setStatus("");
    await element.play();
  }

  function seekMedia(seconds: number): void {
    if (root.disposed) throw new Error("Media player disposed");
    if (!Number.isFinite(seconds)) throw new RangeError("Seek time must be finite");
    if (!Number.isFinite(element.duration)) return;
    element.currentTime = Math.max(0, Math.min(element.duration, seconds));
    sync();
  }

  const component = createComponent<P, HTMLDivElement>(root, initial, (_, props, previous) => {
    validate(props);
    configure?.(props, previous);
    root.update({ attributes: { "aria-label": props.label } });
    media.update({ attributes: {
      "aria-label": props.label, controls: props.nativeControls, loop: props.loop,
      preload: props.preload, hidden: !video && !props.nativeControls, playsinline: video
    } });
    controls.update({ attributes: { hidden: props.nativeControls } });
    if (previous?.volume !== props.volume) element.volume = props.volume;
    if (previous?.muted !== props.muted) element.muted = props.muted;
    if (previous?.playbackRate !== props.playbackRate) {
      element.defaultPlaybackRate = props.playbackRate;
      element.playbackRate = props.playbackRate;
    }
    if (previous?.src !== props.src) {
      element.pause();
      setStatus("");
      media.update({ attributes: { src: props.src || null } });
      if (previous || props.src) element.load();
    }
    sync();
  });

  for (const event of ["loadedmetadata", "durationchange", "timeupdate", "play", "pause", "ended", "volumechange", "ratechange", "seeking", "seeked", "emptied"] as const) {
    media.on(event, notify);
  }
  media.on("error", () => reportError(element.error?.message || "Unable to load media"));
  media.on("playing", () => { setStatus(""); notify(); });
  if (fullscreen) {
    const listener = () => sync();
    doc.addEventListener("fullscreenchange", listener);
    root.addCleanup(() => doc.removeEventListener("fullscreenchange", listener));
  }
  root.addCleanup(() => {
    element.pause();
    element.removeAttribute("src");
    element.load();
  });
  registerElementStyle(root, style);
  const result = component as MediaPlayerHandle<P, E>;
  Object.defineProperties(result, {
    media: { value: element },
    getState: { value() { if (root.disposed) throw new Error("Media player disposed"); return getState(); } },
    play: { value: playMedia },
    pause: { value() { if (root.disposed) throw new Error("Media player disposed"); element.pause(); return result; } },
    seek: { value(seconds: number) { seekMedia(seconds); return result; } }
  });
  return result;
}

export function createAudioPlayer(options: Partial<AudioPlayerProps> = {}, ownerDocument?: Document): AudioPlayerHandle {
  const initial = defaults(options, "Audio player");
  validate(initial);
  return createPlayer(createElement("audio", {}, ownerDocument), initial);
}

export function createVideoPlayer(options: Partial<VideoPlayerProps> = {}, ownerDocument?: Document): VideoPlayerHandle {
  const initial: VideoPlayerProps = { ...defaults(options, "Video player"), poster: options.poster ?? "", tracks: options.tracks ?? [] };
  validate(initial);
  const media = createElement("video", {}, ownerDocument);
  let tracks: ElementHandle<HTMLTrackElement>[] = [];
  try {
    return createPlayer(media, initial, (props, previous) => {
      if (typeof props.poster !== "string" || props.tracks.some(track => !track.src.trim() || !track.label.trim() || !track.language.trim() ||
        (track.kind !== undefined && !["captions", "subtitles"].includes(track.kind))) ||
        props.tracks.filter(track => track.default).length > 1) throw new TypeError("Invalid video tracks");
      media.update({ attributes: { poster: props.poster || null } });
      if (previous?.tracks !== props.tracks) {
        for (const track of tracks) track.dispose();
        tracks = props.tracks.map(track => {
          const item = createElement("track", { attributes: {
            src: track.src, label: track.label, srclang: track.language, kind: track.kind ?? "captions", default: track.default ?? false
          } }, media.element.ownerDocument);
          media.append(item);
          return item;
        });
      }
    });
  } catch (error) {
    media.dispose();
    throw error;
  }
}

import type { ComponentHandle } from "../contract.js";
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
export declare function createAudioPlayer(options?: Partial<AudioPlayerProps>, ownerDocument?: Document): AudioPlayerHandle;
export declare function createVideoPlayer(options?: Partial<VideoPlayerProps>, ownerDocument?: Document): VideoPlayerHandle;

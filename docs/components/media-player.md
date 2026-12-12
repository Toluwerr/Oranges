# Audio Player and Video Player

Both use native HTML media playback, managed resources and Oranges controls. The browser determines supported codecs, streaming formats and playback permissions.

```js
const audio = UI.createAudioPlayer({ src: "audio.ogg", label: "Recording", volume: 0.7 });
const video = UI.createVideoPlayer({
  src: "video.mp4", poster: "cover.jpg",
  tracks: [{ src: "captions.vtt", label: "English", language: "en", default: true }]
});
root.append(audio).append(video);
```

Custom controls provide play/pause, position, volume, mute, playback speed and elapsed time. Video additionally offers fullscreen when the browser exposes and enables its fullscreen API. Set nativeControls true to use the browser's built-in controls instead, including its caption selector when available. Video tracks accept captions or subtitles in browser-supported WebVTT format; a default track can be supplied. The custom interface does not include a track-selection menu.

Use setProps for source, loop, volume (0–1), mute, preload, playback rate (0.5, 0.75, 1, 1.25, 1.5 or 2), poster and tracks. No automatic playback is requested. play returns the browser's Promise; call it from a user gesture and handle rejection. pause and seek are chainable. Seek clamps to the finite duration once metadata is available; live media with unknown or infinite duration cannot be scrubbed in this interface. getState returns actual media state, and onStateChange reports changes from native events. The media property exposes the underlying element for advanced integration; direct changes need not update component props. onError reports native load failures or failures from custom playback and fullscreen controls.

Mobile browsers may restrict volume, autoplay, fullscreen and other media operations. The custom speed control cycles through the supported rates. No custom decoding, adaptive bitrate implementation, recording, DRM, download service or playlist engine is provided. Disposal pauses playback, removes the source and releases listeners; application-created object URLs remain the application's responsibility.

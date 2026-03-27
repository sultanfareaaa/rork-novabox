import createContextHook from "@nkzw/create-context-hook";
import { useState, useCallback, useMemo, useRef, useEffect } from "react";
import { Audio, AVPlaybackStatus } from "expo-av";
import { FileItem } from "@/types";

export interface AudioTrack {
  id: string;
  name: string;
  uri: string;
  thumbnailUrl?: string;
  artist?: string;
  duration?: number;
}

interface PlaybackState {
  isPlaying: boolean;
  isLoaded: boolean;
  isBuffering: boolean;
  positionMillis: number;
  durationMillis: number;
}

const initialPlaybackState: PlaybackState = {
  isPlaying: false,
  isLoaded: false,
  isBuffering: false,
  positionMillis: 0,
  durationMillis: 0,
};

export const [AudioProvider, useAudio] = createContextHook(() => {
  const [currentTrack, setCurrentTrack] = useState<AudioTrack | null>(null);
  const [queue, setQueueState] = useState<AudioTrack[]>([]);
  const [currentIndex, setCurrentIndex] = useState<number>(0);
  const [playbackState, setPlaybackState] = useState<PlaybackState>(initialPlaybackState);
  const soundRef = useRef<Audio.Sound | null>(null);
  const isAudioModeSet = useRef<boolean>(false);
  const queueRef = useRef<AudioTrack[]>([]);
  const currentIndexRef = useRef<number>(0);

  useEffect(() => {
    queueRef.current = queue;
    currentIndexRef.current = currentIndex;
  }, [queue, currentIndex]);

  const setupAudioMode = useCallback(async () => {
    if (isAudioModeSet.current) return;
    try {
      await Audio.setAudioModeAsync({
        staysActiveInBackground: true,
        playsInSilentModeIOS: true,
        shouldDuckAndroid: true,
        playThroughEarpieceAndroid: false,
      });
      isAudioModeSet.current = true;
      console.log("Audio mode configured successfully");
    } catch (error) {
      console.error("Failed to set audio mode:", error);
    }
  }, []);

  const convertFileToTrack = useCallback((file: FileItem): AudioTrack | null => {
    const nameWithoutExt = file.displayName || file.name || "Unknown Track";
    const cleanName = nameWithoutExt.replace(/\.(mp3|wav|m4a|aac|ogg|flac)$/i, "");
    
    const fileUri = file.localUri || file.uri;
    if (!fileUri) {
      console.warn("File has no URI, cannot create audio track:", file.id);
      return null;
    }
    
    return {
      id: file.id,
      name: cleanName,
      uri: fileUri,
      thumbnailUrl: file.thumbnailUrl,
      artist: "Unknown Artist",
    };
  }, []);

  const loadAndPlayTrack = useCallback(async (track: AudioTrack, playbackCallback: (status: AVPlaybackStatus) => void) => {
    try {
      console.log("Loading track:", track.name);
      
      if (soundRef.current) {
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }

      await setupAudioMode();

      const { sound } = await Audio.Sound.createAsync(
        { uri: track.uri },
        { shouldPlay: true },
        playbackCallback
      );

      soundRef.current = sound;
      setCurrentTrack(track);
      console.log("Track loaded and playing:", track.name);
    } catch (error) {
      console.error("Error loading track:", error);
    }
  }, [setupAudioMode]);

  const playNextInternal = useCallback(async (playbackCallback: (status: AVPlaybackStatus) => void) => {
    const currentQueue = queueRef.current;
    const currentIdx = currentIndexRef.current;
    
    if (currentQueue.length === 0) return;
    
    const nextIndex = (currentIdx + 1) % currentQueue.length;
    const nextTrack = currentQueue[nextIndex];
    
    if (nextTrack) {
      setCurrentIndex(nextIndex);
      await loadAndPlayTrack(nextTrack, playbackCallback);
    }
  }, [loadAndPlayTrack]);

  const onPlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    if (!status.isLoaded) {
      setPlaybackState(prev => ({
        ...prev,
        isLoaded: false,
        isBuffering: false,
      }));
      return;
    }

    setPlaybackState({
      isPlaying: status.isPlaying,
      isLoaded: true,
      isBuffering: status.isBuffering,
      positionMillis: status.positionMillis,
      durationMillis: status.durationMillis || 0,
    });

    if (status.didJustFinish && !status.isLooping) {
      console.log("Track finished, playing next...");
      playNextInternal(onPlaybackStatusUpdate);
    }
  }, [playNextInternal]);

  const setQueue = useCallback((files: FileItem[]) => {
    const tracks = files.map(convertFileToTrack).filter((t): t is AudioTrack => t !== null);
    setQueueState(tracks);
    console.log("Queue set with", tracks.length, "tracks");
  }, [convertFileToTrack]);

  const playTrack = useCallback(async (file: FileItem, playlist?: FileItem[]) => {
    const track = convertFileToTrack(file);
    
    if (!track) {
      console.error("Cannot play track: file has no URI");
      return;
    }
    
    if (playlist && playlist.length > 0) {
      const trackQueue = playlist.map(convertFileToTrack).filter((t): t is AudioTrack => t !== null);
      const index = trackQueue.findIndex(t => t.id === track.id);
      setQueueState(trackQueue);
      setCurrentIndex(index >= 0 ? index : 0);
    } else {
      setQueueState([track]);
      setCurrentIndex(0);
    }
    
    await loadAndPlayTrack(track, onPlaybackStatusUpdate);
  }, [convertFileToTrack, loadAndPlayTrack, onPlaybackStatusUpdate]);

  const togglePlayPause = useCallback(async () => {
    if (!soundRef.current) return;

    try {
      if (playbackState.isPlaying) {
        await soundRef.current.pauseAsync();
      } else {
        await soundRef.current.playAsync();
      }
    } catch (error) {
      console.error("Error toggling play/pause:", error);
    }
  }, [playbackState.isPlaying]);

  const playNext = useCallback(async () => {
    if (queue.length <= 1) return;
    
    const nextIndex = (currentIndex + 1) % queue.length;
    const nextTrack = queue[nextIndex];
    
    if (nextTrack) {
      setCurrentIndex(nextIndex);
      await loadAndPlayTrack(nextTrack, onPlaybackStatusUpdate);
    }
  }, [queue, currentIndex, loadAndPlayTrack, onPlaybackStatusUpdate]);

  const seekTo = useCallback(async (positionMillis: number) => {
    if (!soundRef.current) return;

    try {
      await soundRef.current.setPositionAsync(positionMillis);
    } catch (error) {
      console.error("Error seeking:", error);
    }
  }, []);

  const playPrevious = useCallback(async () => {
    if (queue.length <= 1) return;
    
    if (playbackState.positionMillis > 3000) {
      await seekTo(0);
      return;
    }
    
    const prevIndex = currentIndex === 0 ? queue.length - 1 : currentIndex - 1;
    const prevTrack = queue[prevIndex];
    
    if (prevTrack) {
      setCurrentIndex(prevIndex);
      await loadAndPlayTrack(prevTrack, onPlaybackStatusUpdate);
    }
  }, [queue, currentIndex, playbackState.positionMillis, loadAndPlayTrack, onPlaybackStatusUpdate, seekTo]);

  const stopPlayback = useCallback(async () => {
    try {
      if (soundRef.current) {
        await soundRef.current.stopAsync();
        await soundRef.current.unloadAsync();
        soundRef.current = null;
      }
      setCurrentTrack(null);
      setPlaybackState(initialPlaybackState);
    } catch (error) {
      console.error("Error stopping playback:", error);
    }
  }, []);

  useEffect(() => {
    return () => {
      if (soundRef.current) {
        soundRef.current.unloadAsync();
      }
    };
  }, []);

  return useMemo(
    () => ({
      currentTrack,
      queue,
      currentIndex,
      playbackState,
      setQueue,
      playTrack,
      togglePlayPause,
      playNext,
      playPrevious,
      seekTo,
      stopPlayback,
      isPlaying: playbackState.isPlaying,
    }),
    [
      currentTrack,
      queue,
      currentIndex,
      playbackState,
      setQueue,
      playTrack,
      togglePlayPause,
      playNext,
      playPrevious,
      seekTo,
      stopPlayback,
    ]
  );
});

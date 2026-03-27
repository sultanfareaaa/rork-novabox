import React, { useEffect, useState, useRef } from "react";
import {
  View,
  Text,
  StyleSheet,
  TouchableOpacity,
  Image,
  Dimensions,
  Animated,
  Platform,
} from "react-native";
import { useRouter, Stack } from "expo-router";
import { LinearGradient } from "expo-linear-gradient";
import { BlurView } from "expo-blur";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import {
  Play,
  Pause,
  SkipBack,
  SkipForward,
  ChevronDown,
  Music,
  Repeat,
  Shuffle,
  Heart,
  MoreHorizontal,
  Volume2,
} from "lucide-react-native";
import { useAudio } from "@/contexts/AudioContext";


const { width: SCREEN_WIDTH } = Dimensions.get("window");
const ALBUM_ART_SIZE = SCREEN_WIDTH - 80;

function formatTime(millis: number): string {
  const totalSeconds = Math.floor(millis / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes}:${seconds.toString().padStart(2, "0")}`;
}

export default function MusicPlayerScreen() {
  const router = useRouter();
  const insets = useSafeAreaInsets();
  const {
    currentTrack,
    playbackState,
    queue,
    currentIndex,
    togglePlayPause,
    playNext,
    playPrevious,
    seekTo,
  } = useAudio();

  const [sliderValue, setSliderValue] = useState(0);
  const [isSeeking, setIsSeeking] = useState(false);
  const [isLiked, setIsLiked] = useState(false);
  const [repeatMode, setRepeatMode] = useState<"off" | "all" | "one">("off");
  const [shuffleOn, setShuffleOn] = useState(false);

  const pulseAnim = useRef(new Animated.Value(1)).current;


  useEffect(() => {
    if (!currentTrack && queue.length === 0) {
      console.log("No track or queue available, going back");
      router.back();
    }
  }, [currentTrack, queue.length, router]);

  useEffect(() => {
    if (!isSeeking && playbackState.durationMillis > 0) {
      setSliderValue(playbackState.positionMillis / playbackState.durationMillis);
    }
  }, [playbackState.positionMillis, playbackState.durationMillis, isSeeking]);

  useEffect(() => {
    if (playbackState.isPlaying) {
      Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 1.02,
            duration: 1000,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 1000,
            useNativeDriver: true,
          }),
        ])
      ).start();
    } else {
      pulseAnim.stopAnimation();
      pulseAnim.setValue(1);
    }
  }, [playbackState.isPlaying]);

  const handleSeekStart = () => {
    setIsSeeking(true);
  };

  const handleSeekEnd = (value: number) => {
    setIsSeeking(false);
    const positionMillis = value * playbackState.durationMillis;
    seekTo(positionMillis);
  };

  const toggleRepeat = () => {
    const modes: ("off" | "all" | "one")[] = ["off", "all", "one"];
    const currentIdx = modes.indexOf(repeatMode);
    setRepeatMode(modes[(currentIdx + 1) % modes.length]);
  };

  const trackTitle = currentTrack?.name || "Unknown Track";
  const artistName = currentTrack?.artist || "Unknown Artist";
  const albumArt = currentTrack?.thumbnailUrl;

  return (
    <>
      <Stack.Screen
        options={{
          headerShown: false,
          presentation: "modal",
          animation: "slide_from_bottom",
        }}
      />
      
      <View style={styles.container}>
        {albumArt ? (
          <Image
            source={{ uri: albumArt }}
            style={styles.backgroundImage}
            blurRadius={50}
          />
        ) : (
          <LinearGradient
            colors={["#1a1a2e", "#16213e", "#0f3460"]}
            style={styles.backgroundGradient}
          />
        )}
        
        <View style={styles.backgroundOverlay} />

        <View style={[styles.content, { paddingTop: insets.top + 16 }]}>
          <View style={styles.header}>
            <TouchableOpacity
              style={styles.headerButton}
              onPress={() => router.back()}
            >
              <ChevronDown color="#FFFFFF" size={28} />
            </TouchableOpacity>
            
            <View style={styles.headerCenter}>
              <Text style={styles.headerSubtitle}>PLAYING FROM</Text>
              <Text style={styles.headerTitle}>Your Library</Text>
            </View>
            
            <TouchableOpacity style={styles.headerButton}>
              <MoreHorizontal color="#FFFFFF" size={24} />
            </TouchableOpacity>
          </View>

          <View style={styles.albumSection}>
            <Animated.View
              style={[
                styles.albumArtContainer,
                { transform: [{ scale: pulseAnim }] },
              ]}
            >
              {Platform.OS === "ios" ? (
                <BlurView intensity={20} tint="dark" style={styles.albumArtBlur}>
                  {albumArt ? (
                    <Image
                      source={{ uri: albumArt }}
                      style={styles.albumArt}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.albumArtPlaceholder}>
                      <LinearGradient
                        colors={["#4C6FFF", "#6AE4FF"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.placeholderGradient}
                      >
                        <Music color="#FFFFFF" size={80} />
                      </LinearGradient>
                    </View>
                  )}
                </BlurView>
              ) : (
                <View style={styles.albumArtBlurAndroid}>
                  {albumArt ? (
                    <Image
                      source={{ uri: albumArt }}
                      style={styles.albumArt}
                      resizeMode="cover"
                    />
                  ) : (
                    <View style={styles.albumArtPlaceholder}>
                      <LinearGradient
                        colors={["#4C6FFF", "#6AE4FF"]}
                        start={{ x: 0, y: 0 }}
                        end={{ x: 1, y: 1 }}
                        style={styles.placeholderGradient}
                      >
                        <Music color="#FFFFFF" size={80} />
                      </LinearGradient>
                    </View>
                  )}
                </View>
              )}
            </Animated.View>
          </View>

          <View style={styles.trackInfo}>
            <View style={styles.trackTextContainer}>
              <Text style={styles.trackTitle} numberOfLines={1}>
                {trackTitle}
              </Text>
              <Text style={styles.trackArtist} numberOfLines={1}>
                {artistName}
              </Text>
            </View>
            <TouchableOpacity
              style={styles.likeButton}
              onPress={() => setIsLiked(!isLiked)}
            >
              <Heart
                color={isLiked ? "#1DB954" : "#FFFFFF"}
                size={24}
                fill={isLiked ? "#1DB954" : "transparent"}
              />
            </TouchableOpacity>
          </View>

          <View style={styles.progressSection}>
            <TouchableOpacity
              activeOpacity={1}
              style={styles.progressBarContainer}
              onPressIn={handleSeekStart}
              onPress={(e) => {
                const { locationX } = e.nativeEvent;
                const width = SCREEN_WIDTH - 48;
                const newValue = Math.max(0, Math.min(1, locationX / width));
                setSliderValue(newValue);
                handleSeekEnd(newValue);
              }}
            >
              <View style={styles.progressBarBackground}>
                <LinearGradient
                  colors={["#4C6FFF", "#6AE4FF"]}
                  start={{ x: 0, y: 0 }}
                  end={{ x: 1, y: 0 }}
                  style={[
                    styles.progressBarFill,
                    { width: `${sliderValue * 100}%` },
                  ]}
                />
                <View
                  style={[
                    styles.progressKnob,
                    { left: `${sliderValue * 100}%` },
                  ]}
                />
              </View>
            </TouchableOpacity>
            
            <View style={styles.timeLabels}>
              <Text style={styles.timeText}>
                {formatTime(playbackState.positionMillis)}
              </Text>
              <Text style={styles.timeText}>
                {formatTime(playbackState.durationMillis)}
              </Text>
            </View>
          </View>

          <View style={styles.controls}>
            <TouchableOpacity
              style={styles.secondaryControl}
              onPress={() => setShuffleOn(!shuffleOn)}
            >
              <Shuffle
                color={shuffleOn ? "#1DB954" : "#FFFFFF"}
                size={22}
              />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.skipControl}
              onPress={playPrevious}
            >
              <SkipBack color="#FFFFFF" size={32} fill="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.playPauseButton}
              onPress={togglePlayPause}
              activeOpacity={0.8}
            >
              <LinearGradient
                colors={["#FFFFFF", "#F0F0F0"]}
                style={styles.playPauseGradient}
              >
                {playbackState.isPlaying ? (
                  <Pause color="#1A1A1A" size={36} fill="#1A1A1A" />
                ) : (
                  <Play
                    color="#1A1A1A"
                    size={36}
                    fill="#1A1A1A"
                    style={{ marginLeft: 4 }}
                  />
                )}
              </LinearGradient>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.skipControl}
              onPress={playNext}
            >
              <SkipForward color="#FFFFFF" size={32} fill="#FFFFFF" />
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.secondaryControl}
              onPress={toggleRepeat}
            >
              <Repeat
                color={repeatMode !== "off" ? "#1DB954" : "#FFFFFF"}
                size={22}
              />
              {repeatMode === "one" && (
                <View style={styles.repeatOneBadge}>
                  <Text style={styles.repeatOneText}>1</Text>
                </View>
              )}
            </TouchableOpacity>
          </View>

          <View style={[styles.bottomSection, { paddingBottom: insets.bottom + 16 }]}>
            <View style={styles.volumeContainer}>
              <Volume2 color="rgba(255,255,255,0.6)" size={16} />
              <View style={styles.volumeBar}>
                <View style={styles.volumeFill} />
              </View>
            </View>

            {queue.length > 1 && (
              <View style={styles.queueInfo}>
                <Text style={styles.queueText}>
                  {currentIndex + 1} of {queue.length} tracks
                </Text>
              </View>
            )}
          </View>
        </View>
      </View>
    </>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#0D0D0D",
  },
  backgroundImage: {
    ...StyleSheet.absoluteFillObject,
    width: "100%",
    height: "100%",
  },
  backgroundGradient: {
    ...StyleSheet.absoluteFillObject,
  },
  backgroundOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.5)",
  },
  content: {
    flex: 1,
    paddingHorizontal: 24,
  },
  header: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  headerButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  headerCenter: {
    alignItems: "center",
  },
  headerSubtitle: {
    fontSize: 11,
    fontWeight: "600" as const,
    color: "rgba(255, 255, 255, 0.6)",
    letterSpacing: 1.5,
    marginBottom: 4,
  },
  headerTitle: {
    fontSize: 14,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  albumSection: {
    alignItems: "center",
    marginBottom: 32,
  },
  albumArtContainer: {
    width: ALBUM_ART_SIZE,
    height: ALBUM_ART_SIZE,
    borderRadius: 12,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 20 },
    shadowOpacity: 0.5,
    shadowRadius: 30,
    elevation: 20,
  },
  albumArtBlur: {
    width: "100%",
    height: "100%",
    borderRadius: 12,
    overflow: "hidden",
  },
  albumArtBlurAndroid: {
    width: "100%",
    height: "100%",
    borderRadius: 12,
    overflow: "hidden",
    backgroundColor: "rgba(255, 255, 255, 0.1)",
  },
  albumArt: {
    width: "100%",
    height: "100%",
  },
  albumArtPlaceholder: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
  },
  placeholderGradient: {
    width: "100%",
    height: "100%",
    alignItems: "center",
    justifyContent: "center",
    borderRadius: 12,
  },
  trackInfo: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
  },
  trackTextContainer: {
    flex: 1,
    marginRight: 16,
  },
  trackTitle: {
    fontSize: 24,
    fontWeight: "800" as const,
    color: "#FFFFFF",
    marginBottom: 4,
  },
  trackArtist: {
    fontSize: 16,
    fontWeight: "500" as const,
    color: "rgba(255, 255, 255, 0.7)",
  },
  likeButton: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: "center",
    justifyContent: "center",
  },
  progressSection: {
    marginBottom: 24,
  },
  progressBarContainer: {
    height: 24,
    justifyContent: "center",
  },
  progressBarBackground: {
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 2,
    overflow: "visible",
  },
  progressBarFill: {
    height: "100%",
    borderRadius: 2,
  },
  progressKnob: {
    position: "absolute",
    top: -6,
    width: 16,
    height: 16,
    borderRadius: 8,
    backgroundColor: "#FFFFFF",
    marginLeft: -8,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.3,
    shadowRadius: 4,
    elevation: 4,
  },
  timeLabels: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 8,
  },
  timeText: {
    fontSize: 12,
    fontWeight: "500" as const,
    color: "rgba(255, 255, 255, 0.6)",
  },
  controls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 20,
    marginBottom: 32,
  },
  secondaryControl: {
    width: 44,
    height: 44,
    alignItems: "center",
    justifyContent: "center",
  },
  skipControl: {
    width: 56,
    height: 56,
    alignItems: "center",
    justifyContent: "center",
  },
  playPauseButton: {
    width: 72,
    height: 72,
    borderRadius: 36,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 8,
    elevation: 8,
  },
  playPauseGradient: {
    width: "100%",
    height: "100%",
    borderRadius: 36,
    alignItems: "center",
    justifyContent: "center",
  },
  repeatOneBadge: {
    position: "absolute",
    top: 6,
    right: 6,
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: "#1DB954",
    alignItems: "center",
    justifyContent: "center",
  },
  repeatOneText: {
    fontSize: 9,
    fontWeight: "700" as const,
    color: "#FFFFFF",
  },
  bottomSection: {
    flex: 1,
    justifyContent: "flex-end",
  },
  volumeContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    marginBottom: 16,
  },
  volumeBar: {
    flex: 1,
    height: 4,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 2,
  },
  volumeFill: {
    width: "70%",
    height: "100%",
    backgroundColor: "rgba(255, 255, 255, 0.6)",
    borderRadius: 2,
  },
  queueInfo: {
    alignItems: "center",
  },
  queueText: {
    fontSize: 13,
    fontWeight: "500" as const,
    color: "rgba(255, 255, 255, 0.5)",
  },
});

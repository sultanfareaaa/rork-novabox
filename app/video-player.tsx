import React, { useEffect, useState, useRef, useCallback } from "react";
import {
  View,
  Text,
  StyleSheet,
  Dimensions,
  TouchableOpacity,
  StatusBar,
  Animated,
  TouchableWithoutFeedback,
  Platform,
  Alert,
} from "react-native";
import { useLocalSearchParams, useRouter, Stack } from "expo-router";
import { Video, ResizeMode, AVPlaybackStatus, AVPlaybackStatusSuccess } from "expo-av";
import * as ScreenOrientation from "expo-screen-orientation";
import Slider from "@react-native-community/slider";
import { FileItem } from "@/types";
import { X, Play, Pause, RotateCcw, RotateCw } from "lucide-react-native";
import { fileRepository } from "@/repositories/FileRepository";
import { usePremium } from "@/contexts/PremiumContext";
import ContentGateOverlay from "@/components/ads/ContentGateOverlay";
import { PremiumPromoModal } from "@/components/premium/PremiumPromoModal";
import { showInterstitial } from "@/services/ads/interstitial";
import { runContentGate } from "@/services/gating/contentGate";

function formatTime(milliseconds: number): string {
  const totalSeconds = Math.floor(milliseconds / 1000);
  const minutes = Math.floor(totalSeconds / 60);
  const seconds = totalSeconds % 60;
  return `${minutes.toString().padStart(2, "0")}:${seconds.toString().padStart(2, "0")}`;
}

export default function VideoPlayerScreen() {
  const params = useLocalSearchParams<{ fileId?: string; file?: string }>();
  const router = useRouter();
  const { isPremium } = usePremium();
  const videoRef = useRef<Video>(null);
  const [file, setFile] = useState<FileItem | null>(null);
  const [videoUri, setVideoUri] = useState<string>("");
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [showGateOverlay, setShowGateOverlay] = useState<boolean>(false);
  const [showPromoModal, setShowPromoModal] = useState<boolean>(false);
  const [gateComplete, setGateComplete] = useState<boolean>(false);

  
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [position, setPosition] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [isBuffering, setIsBuffering] = useState<boolean>(false);
  
  const [showControls, setShowControls] = useState<boolean>(true);
  const controlsOpacity = useRef(new Animated.Value(1)).current;
  const controlsTimeout = useRef<ReturnType<typeof setTimeout> | null>(null);
  
  const [seekAnimation, setSeekAnimation] = useState<{ direction: "forward" | "backward"; key: number } | null>(null);
  const seekOpacity = useRef(new Animated.Value(0)).current;
  
  const lastTapRef = useRef<{ time: number; x: number } | null>(null);

  useEffect(() => {
    const setupOrientation = async () => {
      try {
        await ScreenOrientation.lockAsync(ScreenOrientation.OrientationLock.LANDSCAPE);
        if (Platform.OS !== "web") {
          StatusBar.setHidden(true);
        }
        console.log("Orientation locked to landscape");
      } catch (error) {
        console.error("Failed to lock orientation:", error);
      }
    };

    setupOrientation();

    return () => {
      ScreenOrientation.unlockAsync()
        .then(() => {
          console.log("Orientation unlocked");
          if (Platform.OS !== "web") {
            StatusBar.setHidden(false);
          }
        })
        .catch((err) => console.error("Failed to unlock orientation:", err));
    };
  }, []);

  useEffect(() => {
    const loadFile = async () => {
      try {
        setIsLoading(true);
        let loadedFile: FileItem | null = null;
        
        if (params.fileId) {
          console.log("[VideoPlayer] Loading video file by ID:", params.fileId);
          loadedFile = await fileRepository.getFileById(params.fileId as string);
          if (!loadedFile) {
            console.error("[VideoPlayer] File not found with ID:", params.fileId);
            Alert.alert("Error", "Video file not found");
            return;
          }
        } else if (params.file) {
          loadedFile = JSON.parse(params.file as string) as FileItem;
        }

        if (loadedFile) {
          setFile(loadedFile);
          
          if (loadedFile.isOffline && loadedFile.localUri) {
            console.log("[VideoPlayer] Using local URI for offline video:", loadedFile.localUri);
            setVideoUri(loadedFile.localUri);
          } else if (loadedFile.uri) {
            console.log("[VideoPlayer] Using public URI from file:", loadedFile.uri.substring(0, 50));
            setVideoUri(loadedFile.uri);
          } else {
            console.error("[VideoPlayer] No video URI available for file:", loadedFile.id);
            Alert.alert(
              "Error",
              "Unable to load video. The file might be missing from cloud storage."
            );
          }
        }
      } catch (error) {
        console.error("[VideoPlayer] Failed to load file:", error);
        Alert.alert("Error", "Failed to load video file");
      } finally {
        setIsLoading(false);
      }
    };

    loadFile();
  }, [params.fileId, params.file]);

  useEffect(() => {
    const runGate = async () => {
      if (!videoUri || isLoading) return;

      if (isPremium) {
        console.log("[VideoPlayer] Premium user, skipping gate");
        setGateComplete(true);
        return;
      }

      if (Platform.OS === "web") {
        console.log("[VideoPlayer] Web platform, skipping gate");
        setGateComplete(true);
        return;
      }

      console.log("[VideoPlayer] Running content gate");

      await runContentGate("video", isPremium, {
        onShowAdOverlay: () => setShowGateOverlay(true),
        onHideAdOverlay: () => setShowGateOverlay(false),
        onShowPromo: () => setShowPromoModal(true),
      }, showInterstitial);

      setGateComplete(true);
    };

    runGate();
  }, [videoUri, isLoading, isPremium]);

  const handlePromoClose = () => {
    setShowPromoModal(false);
  };



  useEffect(() => {
    const video = videoRef.current;
    return () => {
      if (video) {
        video.unloadAsync();
      }
    };
  }, []);

  const hideControls = useCallback(() => {
    Animated.timing(controlsOpacity, {
      toValue: 0,
      duration: 300,
      useNativeDriver: true,
    }).start(() => setShowControls(false));
  }, [controlsOpacity]);

  const showControlsTemporarily = useCallback(() => {
    setShowControls(true);
    Animated.timing(controlsOpacity, {
      toValue: 1,
      duration: 300,
      useNativeDriver: true,
    }).start();

    if (controlsTimeout.current) {
      clearTimeout(controlsTimeout.current);
    }

    if (isPlaying) {
      controlsTimeout.current = setTimeout(() => {
        hideControls();
      }, 3000);
    }
  }, [isPlaying, hideControls, controlsOpacity]);

  useEffect(() => {
    if (controlsTimeout.current) {
      clearTimeout(controlsTimeout.current);
      controlsTimeout.current = null;
    }

    if (!isPlaying) {
      setShowControls(true);
      controlsOpacity.setValue(1);
    } else if (isPlaying && showControls) {
      controlsTimeout.current = setTimeout(() => {
        hideControls();
      }, 3000);
    }

    return () => {
      if (controlsTimeout.current) {
        clearTimeout(controlsTimeout.current);
        controlsTimeout.current = null;
      }
    };
  }, [isPlaying, showControls, hideControls, controlsOpacity]);

  const onPlaybackStatusUpdate = useCallback((status: AVPlaybackStatus) => {
    if (status.isLoaded) {
      const successStatus = status as AVPlaybackStatusSuccess;
      setIsPlaying(successStatus.isPlaying);
      setPosition(successStatus.positionMillis);
      setDuration(successStatus.durationMillis || 0);
      setIsBuffering(successStatus.isBuffering);
    } else if (!status.isLoaded && status.error) {
      console.error("[VideoPlayer] Video playback error:", status.error);
      Alert.alert(
        "Playback Error",
        "Video failed to load. The file may be missing from storage.",
        [
          { text: "Close", style: "cancel" },
        ]
      );
    }
  }, []);

  const togglePlayPause = async () => {
    if (!videoRef.current) return;

    if (isPlaying) {
      await videoRef.current.pauseAsync();
    } else {
      await videoRef.current.playAsync();
      showControlsTemporarily();
    }
  };

  const handleSeek = async (value: number) => {
    if (!videoRef.current) return;
    await videoRef.current.setPositionAsync(value);
  };

  const seekBySeconds = async (seconds: number) => {
    if (!videoRef.current) return;
    const newPosition = Math.max(0, Math.min(position + seconds * 1000, duration));
    await videoRef.current.setPositionAsync(newPosition);
  };

  const showSeekAnimation = (direction: "forward" | "backward") => {
    setSeekAnimation({ direction, key: Date.now() });
    
    seekOpacity.setValue(0);
    Animated.sequence([
      Animated.timing(seekOpacity, {
        toValue: 1,
        duration: 200,
        useNativeDriver: true,
      }),
      Animated.timing(seekOpacity, {
        toValue: 0,
        duration: 300,
        delay: 300,
        useNativeDriver: true,
      }),
    ]).start(() => setSeekAnimation(null));
  };

  const handleScreenTap = (event: any) => {
    const { locationX } = event.nativeEvent;
    const screenWidth = Dimensions.get("window").width;
    const now = Date.now();

    if (lastTapRef.current && now - lastTapRef.current.time < 300 && Math.abs(locationX - lastTapRef.current.x) < 100) {
      if (locationX < screenWidth / 2) {
        seekBySeconds(-10);
        showSeekAnimation("backward");
      } else {
        seekBySeconds(10);
        showSeekAnimation("forward");
      }
      lastTapRef.current = null;
    } else {
      lastTapRef.current = { time: now, x: locationX };
      showControlsTemporarily();
    }
  };

  const handleClose = async () => {
    if (videoRef.current) {
      await videoRef.current.pauseAsync();
    }
    router.back();
  };

  if (isLoading) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.loadingText}>Loading video...</Text>
      </View>
    );
  }

  if (!file) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>File not found</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <X color="#FFFFFF" size={20} />
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  if (file.type !== "video") {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>This file is not a video</Text>
        <TouchableOpacity style={styles.backButton} onPress={() => router.back()}>
          <X color="#FFFFFF" size={20} />
          <Text style={styles.backButtonText}>Go Back</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <View style={styles.container}>
      <Stack.Screen options={{ headerShown: false }} />
      <TouchableWithoutFeedback onPress={handleScreenTap}>
        <View style={styles.videoContainer}>
          {gateComplete && (
            <Video
              ref={videoRef}
              style={styles.video}
              source={{ uri: videoUri }}
              resizeMode={ResizeMode.CONTAIN}
              isLooping={false}
              onPlaybackStatusUpdate={onPlaybackStatusUpdate}
              shouldPlay={false}
              onError={(error) => {
                console.error("[VideoPlayer] Video component error:", error);
                console.log("[VideoPlayer] File may be missing or link expired");
              }}
            />
          )}

          <ContentGateOverlay visible={showGateOverlay} />

          {seekAnimation && (
            <Animated.View
              key={seekAnimation.key}
              style={[
                styles.seekAnimationContainer,
                {
                  opacity: seekOpacity,
                  left: seekAnimation.direction === "backward" ? "25%" : "65%",
                },
              ]}
            >
              <View style={styles.seekAnimationCircle}>
                {seekAnimation.direction === "backward" ? (
                  <RotateCcw color="#FFFFFF" size={32} />
                ) : (
                  <RotateCw color="#FFFFFF" size={32} />
                )}
              </View>
              <Text style={styles.seekAnimationText}>
                {seekAnimation.direction === "backward" ? "-10s" : "+10s"}
              </Text>
            </Animated.View>
          )}

          {showControls && (
            <Animated.View style={[styles.controlsOverlay, { opacity: controlsOpacity }]}>
              <View style={styles.topControls}>
                <Text style={styles.videoTitle} numberOfLines={1}>
                  {file.name}
                </Text>
                <TouchableOpacity onPress={handleClose} style={styles.closeButton}>
                  <X color="#FFFFFF" size={28} />
                </TouchableOpacity>
              </View>

              <TouchableOpacity onPress={togglePlayPause} style={styles.centerPlayButton}>
                {isBuffering ? (
                  <View style={styles.bufferingIndicator}>
                    <Text style={styles.bufferingText}>Loading...</Text>
                  </View>
                ) : isPlaying ? (
                  <Pause color="#FFFFFF" size={64} fill="#FFFFFF" />
                ) : (
                  <Play color="#FFFFFF" size={64} fill="#FFFFFF" />
                )}
              </TouchableOpacity>

              <View style={styles.bottomControls}>
                <View style={styles.progressContainer}>
                  <Text style={styles.timeText}>{formatTime(position)}</Text>
                  <Slider
                    style={styles.slider}
                    minimumValue={0}
                    maximumValue={duration || 1}
                    value={position}
                    onSlidingComplete={handleSeek}
                    minimumTrackTintColor="#FF3B30"
                    maximumTrackTintColor="rgba(255, 255, 255, 0.3)"
                    thumbTintColor="#FF3B30"
                  />
                  <Text style={styles.timeText}>{formatTime(duration)}</Text>
                </View>
              </View>
            </Animated.View>
          )}
        </View>
      </TouchableWithoutFeedback>

      <PremiumPromoModal
        visible={showPromoModal}
        onClose={handlePromoClose}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: "#000000",
  },
  centerContainer: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#000000",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 16,
    paddingVertical: 12,
    paddingHorizontal: 20,
    backgroundColor: "rgba(255, 255, 255, 0.2)",
    borderRadius: 8,
  },
  backButtonText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: "600" as const,
  },
  loadingText: {
    fontSize: 18,
    color: "#FFFFFF",
    textAlign: "center",
  },
  errorText: {
    fontSize: 18,
    color: "#FF3B30",
    textAlign: "center",
  },
  videoContainer: {
    flex: 1,
    position: "relative",
    backgroundColor: "#000000",
  },
  video: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "#000000",
  },
  controlsOverlay: {
    ...StyleSheet.absoluteFillObject,
    backgroundColor: "rgba(0, 0, 0, 0.4)",
    justifyContent: "space-between",
    zIndex: 10,
  },
  topControls: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 20,
    paddingTop: 40,
    paddingBottom: 20,
  },
  videoTitle: {
    flex: 1,
    fontSize: 18,
    color: "#FFFFFF",
    fontWeight: "600" as const,
    marginRight: 12,
  },
  closeButton: {
    padding: 8,
  },
  centerPlayButton: {
    position: "absolute",
    top: "50%",
    left: "50%",
    transform: [{ translateX: -32 }, { translateY: -32 }],
    width: 64,
    height: 64,
    justifyContent: "center",
    alignItems: "center",
    zIndex: 20,
  },
  bufferingIndicator: {
    width: 64,
    height: 64,
    justifyContent: "center",
    alignItems: "center",
  },
  bufferingText: {
    color: "#FFFFFF",
    fontSize: 12,
  },
  bottomControls: {
    paddingHorizontal: 20,
    paddingBottom: 40,
  },
  progressContainer: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  slider: {
    flex: 1,
    height: 40,
  },
  timeText: {
    fontSize: 14,
    color: "#FFFFFF",
    fontWeight: "500" as const,
    minWidth: 48,
    textAlign: "center",
  },
  seekAnimationContainer: {
    position: "absolute",
    top: "50%",
    transform: [{ translateY: -60 }],
    alignItems: "center",
    zIndex: 15,
  },
  seekAnimationCircle: {
    width: 80,
    height: 80,
    borderRadius: 40,
    backgroundColor: "rgba(0, 0, 0, 0.7)",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  seekAnimationText: {
    fontSize: 16,
    color: "#FFFFFF",
    fontWeight: "700" as const,
  },
});

// RORK: Updated logo to use app icon instead of emoji
// RORK: Removed extra colored background behind app icon on login screen
import React, { useState } from "react";
import {
  View,
  Text,
  TextInput,
  TouchableOpacity,
  StyleSheet,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Alert,
  Image,
} from "react-native";
import { LinearGradient } from "expo-linear-gradient";
import { SafeAreaView } from "react-native-safe-area-context";
import { useAuth } from "@/contexts/AuthContext";
import { LogIn, UserPlus, Mail, Lock, User } from "lucide-react-native";
import colors from "@/constants/colors";
import { useLocalSearchParams, useRouter } from "expo-router";

export default function AuthScreen() {
  const { signUp, login } = useAuth();
  const router = useRouter();
  const params = useLocalSearchParams<{ returnTo?: string }>();
  const [isSignUp, setIsSignUp] = useState<boolean>(false);
  const [email, setEmail] = useState<string>("");
  const [password, setPassword] = useState<string>("");
  const [displayName, setDisplayName] = useState<string>("");
  const [isSubmitting, setIsSubmitting] = useState<boolean>(false);

  const validateEmail = (email: string): boolean => {
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    return emailRegex.test(email);
  };

  const handleSubmit = async () => {
    if (!email.trim()) {
      Alert.alert("Error", "Please enter your email");
      return;
    }

    if (!validateEmail(email)) {
      Alert.alert("Error", "Please enter a valid email address");
      return;
    }

    if (!password.trim()) {
      Alert.alert("Error", "Please enter your password");
      return;
    }

    if (password.length < 6) {
      Alert.alert("Error", "Password must be at least 6 characters");
      return;
    }

    if (isSignUp && !displayName.trim()) {
      Alert.alert("Error", "Please enter your display name");
      return;
    }

    setIsSubmitting(true);

    try {
      const result = isSignUp
        ? await signUp(email, password, displayName)
        : await login(email, password);

      if (result.success && result.error) {
        Alert.alert("Success", result.error);
      } else if (!result.success && result.error) {
        Alert.alert("Error", result.error);
      } else if (result.success) {
        if (params.returnTo) {
          router.replace(params.returnTo as any);
        } else if (isSignUp) {
          Alert.alert("Success", "Account created successfully!");
        }
      }
    } catch (error) {
      Alert.alert("Error", "An unexpected error occurred");
      console.error("Auth error:", error);
    } finally {
      setIsSubmitting(false);
    }
  };

  const toggleMode = () => {
    setIsSignUp(!isSignUp);
    setEmail("");
    setPassword("");
    setDisplayName("");
  };

  return (
    <SafeAreaView style={styles.safeArea} edges={["top", "bottom"]}>
      <View style={styles.backgroundShapeContainer}>
        <View style={[styles.backgroundShape, styles.backgroundShape1]} />
        <View style={[styles.backgroundShape, styles.backgroundShape2]} />
      </View>

      <KeyboardAvoidingView
        behavior={Platform.OS === "ios" ? "padding" : "height"}
        style={styles.container}
      >
      <ScrollView
        contentContainerStyle={styles.scrollContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.header}>
          <View style={styles.logoContainer}>
            <Image
              source={require("@/assets/images/icon.png")}
              style={styles.logo}
              resizeMode="contain"
            />
          </View>
          <Text style={styles.title}>NovaBox</Text>
          <Text style={styles.subtitle}>Smart Cloud Storage</Text>
        </View>

        <View style={styles.form}>
          <Text style={styles.formTitle}>
            {isSignUp ? "Create Account" : "Welcome Back"}
          </Text>
          <Text style={styles.formSubtitle}>
            {isSignUp 
              ? "Sign up to start storing your files securely"
              : "Login to access your files"}
          </Text>

          {isSignUp && (
            <View style={styles.inputContainer}>
              <View style={styles.inputWrapper}>
                <View style={styles.inputIcon}>
                  <User color={colors.primary} size={20} />
                </View>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your name"
                  placeholderTextColor="#9CA3AF"
                  value={displayName}
                  onChangeText={setDisplayName}
                  autoCapitalize="words"
                  testID="display-name-input"
                />
              </View>
            </View>
          )}

          <View style={styles.inputContainer}>
            <View style={styles.inputWrapper}>
              <View style={styles.inputIcon}>
                <Mail color={colors.primary} size={20} />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Enter your email"
                placeholderTextColor="#9CA3AF"
                value={email}
                onChangeText={setEmail}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                testID="email-input"
              />
            </View>
          </View>

          <View style={styles.inputContainer}>
            <View style={styles.inputWrapper}>
              <View style={styles.inputIcon}>
                <Lock color={colors.primary} size={20} />
              </View>
              <TextInput
                style={styles.input}
                placeholder="Enter your password"
                placeholderTextColor="#9CA3AF"
                value={password}
                onChangeText={setPassword}
                secureTextEntry
                autoCapitalize="none"
                testID="password-input"
              />
            </View>
          </View>

          {!isSignUp && (
            <TouchableOpacity
              onPress={() => router.push("/forgot-password" as any)}
              style={styles.forgotPasswordContainer}
              activeOpacity={0.7}
            >
              <Text style={styles.forgotPasswordText}>Forgot password?</Text>
            </TouchableOpacity>
          )}

          <TouchableOpacity
            style={styles.submitButtonContainer}
            onPress={handleSubmit}
            disabled={isSubmitting}
            testID="submit-button"
            activeOpacity={0.8}
          >
            <LinearGradient
              colors={isSubmitting ? ["#93C5FD", "#BFDBFE"] : [colors.gradient.start, colors.gradient.end]}
              start={{ x: 0, y: 0 }}
              end={{ x: 1, y: 0 }}
              style={styles.submitButton}
            >
              {isSubmitting ? (
                <ActivityIndicator color="#FFFFFF" size="small" />
              ) : (
                <>
                  {isSignUp ? (
                    <UserPlus color="#FFFFFF" size={20} />
                  ) : (
                    <LogIn color="#FFFFFF" size={20} />
                  )}
                  <Text style={styles.submitButtonText}>
                    {isSignUp ? "Sign Up" : "Login"}
                  </Text>
                </>
              )}
            </LinearGradient>
          </TouchableOpacity>

          <View style={styles.toggleContainer}>
            <Text style={styles.toggleText}>
              {isSignUp ? "Already have an account?" : "Don't have an account?"}
            </Text>
            <TouchableOpacity onPress={toggleMode} testID="toggle-mode-button">
              <Text style={styles.toggleButton}>
                {isSignUp ? "Login" : "Sign Up"}
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: "#F5F7FA",
  },
  backgroundShapeContainer: {
    position: "absolute",
    top: 0,
    left: 0,
    right: 0,
    bottom: 0,
    overflow: "hidden",
  },
  backgroundShape: {
    position: "absolute",
    borderRadius: 9999,
    opacity: 0.08,
  },
  backgroundShape1: {
    width: 400,
    height: 400,
    backgroundColor: colors.gradient.start,
    top: -200,
    right: -150,
  },
  backgroundShape2: {
    width: 350,
    height: 350,
    backgroundColor: colors.gradient.end,
    bottom: -100,
    left: -150,
  },
  container: {
    flex: 1,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
    padding: 24,
  },
  header: {
    alignItems: "center",
    marginBottom: 48,
  },
  logoContainer: {
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 20,
  },
  logo: {
    width: 96,
    height: 96,
  },
  title: {
    fontSize: 40,
    fontWeight: "800" as const,
    color: "#1A1A1A",
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 17,
    color: "#6B7280",
    fontWeight: "600" as const,
  },
  form: {
    backgroundColor: "#FFFFFF",
    borderRadius: 28,
    padding: 28,
    shadowColor: "#000",
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.1,
    shadowRadius: 20,
    elevation: 6,
  },
  formTitle: {
    fontSize: 28,
    fontWeight: "800" as const,
    color: "#1A1A1A",
    marginBottom: 8,
    textAlign: "center",
  },
  formSubtitle: {
    fontSize: 15,
    color: "#6B7280",
    marginBottom: 28,
    textAlign: "center",
    fontWeight: "500" as const,
  },
  inputContainer: {
    marginBottom: 16,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: "#F9FAFB",
    borderWidth: 2,
    borderColor: "#E5E7EB",
    borderRadius: 16,
    overflow: "hidden",
  },
  inputIcon: {
    width: 50,
    alignItems: "center",
    justifyContent: "center",
  },
  input: {
    flex: 1,
    padding: 16,
    paddingLeft: 0,
    fontSize: 16,
    color: "#1A1A1A",
    fontWeight: "600" as const,
  },
  submitButtonContainer: {
    borderRadius: 16,
    overflow: "hidden",
    marginTop: 12,
    shadowColor: colors.primary,
    shadowOffset: { width: 0, height: 6 },
    shadowOpacity: 0.3,
    shadowRadius: 12,
    elevation: 6,
  },
  submitButton: {
    padding: 18,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 10,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 17,
    fontWeight: "700" as const,
  },
  forgotPasswordContainer: {
    alignItems: "flex-end",
    marginTop: 8,
  },
  forgotPasswordText: {
    fontSize: 13,
    color: colors.primary,
    fontWeight: "600" as const,
  },
  toggleContainer: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    marginTop: 24,
    gap: 6,
  },
  toggleText: {
    fontSize: 15,
    color: "#6B7280",
    fontWeight: "500" as const,
  },
  toggleButton: {
    fontSize: 15,
    fontWeight: "700" as const,
    color: colors.primary,
  },
});

import React, { useState } from "react";
import {
  Alert,
  KeyboardAvoidingView,
  Platform,
  StyleSheet,
  Text,
  TextInput,
  TouchableOpacity,
  View,
} from "react-native";
import { Stack, useRouter } from "expo-router";
import { Mail } from "lucide-react-native";

import { useAuth } from "@/contexts/AuthContext";
import { useTheme } from "@/contexts/ThemeContext";
import colors from "@/constants/colors";

export default function ForgotPasswordScreen() {
  const router = useRouter();
  const { resetPassword } = useAuth();
  const { colors: themeColors } = useTheme();

  const [email, setEmail] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async () => {
    if (!email.trim()) {
      Alert.alert("Missing email", "Please enter the email for your NovaBox account.");
      return;
    }

    try {
      setIsSubmitting(true);
      const { success, error } = await resetPassword(email.trim());

      if (!success) {
        Alert.alert("Something went wrong", error || "We could not send the reset link. Please try again.");
        return;
      }

      Alert.alert(
        "Check your email",
        "If an account exists for this email, we just sent you password reset instructions.",
        [
          {
            text: "OK",
            onPress: () => router.back(),
          },
        ]
      );
    } catch (err: any) {
      console.error("Forgot password error:", err);
      Alert.alert("Something went wrong", "Please try again in a moment.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const isButtonDisabled = !email.trim() || isSubmitting;

  return (
    <>
      <Stack.Screen
        options={{
          title: "Reset password",
          headerStyle: { backgroundColor: themeColors.background },
          headerTintColor: themeColors.text,
          headerTitleStyle: { fontSize: 17, fontWeight: "600" },
        }}
      />

      <KeyboardAvoidingView
        style={[styles.flex, { backgroundColor: themeColors.background }]}
        behavior={Platform.OS === "ios" ? "padding" : undefined}
      >
        <View style={styles.contentContainer}>
          <View
            style={[
              styles.card,
              {
                backgroundColor: themeColors.card,
                borderColor: themeColors.border,
                shadowColor: colors.primary,
              },
            ]}
          >
            <Text style={[styles.title, { color: themeColors.text }]}>Reset your password</Text>
            <Text
              style={[
                styles.subtitle,
                { color: themeColors.mutedText || "rgba(148, 163, 184, 0.9)" },
              ]}
            >
              Enter the email you used for NovaBox and we'll send you a secure link to create a new password.
            </Text>

            <View
              style={[
                styles.inputContainer,
                {
                  backgroundColor: themeColors.surface,
                  borderColor: themeColors.border,
                },
              ]}
            >
              <Mail
                size={20}
                color={themeColors.mutedText || "rgba(148, 163, 184, 0.9)"}
                style={styles.inputIcon}
              />
              <TextInput
                value={email}
                onChangeText={setEmail}
                placeholder="Email address"
                placeholderTextColor={themeColors.mutedText || "rgba(148, 163, 184, 0.7)"}
                keyboardType="email-address"
                autoCapitalize="none"
                autoCorrect={false}
                style={[styles.input, { color: themeColors.text }]}
                returnKeyType="send"
                onSubmitEditing={handleSubmit}
              />
            </View>

            <TouchableOpacity
              activeOpacity={0.9}
              onPress={handleSubmit}
              disabled={isButtonDisabled}
              style={[
                styles.submitButton,
                {
                  backgroundColor: isButtonDisabled
                    ? "rgba(79, 70, 229, 0.35)"
                    : colors.primary,
                  shadowColor: colors.primary,
                },
              ]}
            >
              <Text style={styles.submitButtonText}>
                {isSubmitting ? "Sending reset link..." : "Send reset link"}
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.backToLoginButton}
              activeOpacity={0.7}
              onPress={() => router.back()}
            >
              <Text
                style={[
                  styles.backToLoginText,
                  { color: themeColors.mutedText || "rgba(148, 163, 184, 0.9)" },
                ]}
              >
                Remember your password?{" "}
                <Text style={[styles.backToLoginTextBold, { color: colors.primary }]}>
                  Back to sign in
                </Text>
              </Text>
            </TouchableOpacity>
          </View>
        </View>
      </KeyboardAvoidingView>
    </>
  );
}

const styles = StyleSheet.create({
  flex: {
    flex: 1,
  },
  contentContainer: {
    flex: 1,
    paddingHorizontal: 20,
    paddingTop: 24,
    paddingBottom: 32,
    justifyContent: "center",
  },
  card: {
    borderRadius: 24,
    paddingHorizontal: 20,
    paddingVertical: 24,
    borderWidth: 1,
    shadowOpacity: 0.25,
    shadowOffset: { width: 0, height: 20 },
    shadowRadius: 40,
    elevation: 12,
  },
  title: {
    fontSize: 24,
    fontWeight: "700",
    letterSpacing: 0.4,
    marginBottom: 8,
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 24,
  },
  inputContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderRadius: 999,
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderWidth: 1,
    marginBottom: 18,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    fontSize: 15,
  },
  submitButton: {
    borderRadius: 999,
    paddingVertical: 14,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 6,
  },
  submitButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "600",
  },
  backToLoginButton: {
    marginTop: 16,
    alignItems: "center",
  },
  backToLoginText: {
    fontSize: 13,
  },
  backToLoginTextBold: {
    fontSize: 13,
    fontWeight: "600",
  },
});
